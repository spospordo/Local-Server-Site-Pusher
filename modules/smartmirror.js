const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const logger = require('./logger');
const axios = require('axios');
const Parser = require('rss-parser');
const ical = require('node-ical');
const { isValidTimeZone, partsInZone, wallToUtc } = require('./ai-calendar');
const SunCalc = require('suncalc');
const { gunzipSync } = require('zlib');

// Read version from package.json
const packageJson = require('../package.json');
const APP_VERSION = packageJson.version;
const APP_NAME = packageJson.name;

// Configuration constants
const CACHE_MIN_INTERVAL_MS = 5000; // Minimum time between Home Assistant requests
const DEFAULT_CALENDAR_CACHE_TTL = 600; // Default: 10 minutes in seconds
const CALENDAR_WINDOW_DAYS = 30;
const MAX_CALENDAR_OCCURRENCES_PER_EVENT = 10000;
const MAX_CALENDAR_BYTES = 10 * 1024 * 1024;
const CALENDAR_CACHE_BACKOFF_MS = 30000; // 30 seconds backoff on errors
const DEFAULT_HA_REFRESH_INTERVAL_MS = 60000; // Default HA data refresh: 1 minute

let config = null;
const CONFIG_FILE = path.join(__dirname, '..', 'config', 'smartmirror-config.json.enc');
const ENCRYPTION_KEY = process.env.SMARTMIRROR_KEY || 'smartmirror-default-key-change-in-production';

// Calendar cache state - stores fetched calendar data with metadata
const calendarCache = {
  data: null,           // Cached calendar events
  key: null,
  timestamp: 0,         // When data was last fetched
  etags: {},           // ETags by URL for conditional requests
  lastModified: {},    // Last-Modified headers by URL
  errors: {},          // Error state by URL
  lastFetchAttempt: 0  // Last attempt timestamp (for backoff)
};

// Minimum traffic delay (in seconds) considered notable enough to highlight in the UI
const NOTABLE_TRAFFIC_DELAY_SECONDS = 300; // 5 minutes
const driveTimeCache = {
  geocode: {},  // normalizedAddress -> { lat, lon, timestamp }
  routes: {},   // "lat,lon:lat,lon" -> { travelTimeSeconds, trafficDelaySeconds, timestamp }
  weather: {}   // "lat,lon:dateStr" -> { temp, icon, uvIndex, hasRain, precipChance, condition, units, timestamp }
};
const DRIVE_TIME_GEOCODE_TTL = 24 * 60 * 60 * 1000; // 24 hours for geocoded addresses
const DRIVE_TIME_ROUTE_TTL = 30 * 60 * 1000;         // 30 minutes for route calculations
const DRIVE_TIME_WEATHER_TTL = 30 * 60 * 1000;       // 30 minutes for destination weather
const DRIVE_TIME_URL_PATTERN = /\b(?:https?:\/\/|www\.)\S+/gi;
const DRIVE_TIME_VIRTUAL_LOCATION_PATTERN = /\b(?:zoom|google\s+meet|meet\.google|microsoft\s+teams|teams\.microsoft|webex|gotomeeting|go\s+to\s+meeting|whereby|bluejeans|jitsi|dial-?in|conference\s+call|phone\s+call|telehealth|virtual|online|webinar|livestream)\b/i;
const DRIVE_TIME_STREET_TYPE_PATTERN = /\b(?:st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane|dr|drive|ct|court|cir|circle|trl|trail|ter|terrace|way|pkwy|parkway|pl|place|hwy|highway)\b/i;
const DRIVE_TIME_CITY_STATE_PATTERN = /,\s*[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?\b/;
const DRIVE_TIME_ZIP_PATTERN = /\b\d{5}(?:-\d{4})?\b/;
const DRIVE_TIME_INTERSECTION_PATTERN = /\b(?:[A-Za-z0-9.'-]+\s+(?:st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane|dr|drive|ct|court|cir|circle|trl|trail|ter|terrace|way|pkwy|parkway|pl|place|hwy|highway))\s*(?:&|and|@)\s*(?:[A-Za-z0-9.'-]+\s+(?:st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane|dr|drive|ct|court|cir|circle|trl|trail|ter|terrace|way|pkwy|parkway|pl|place|hwy|highway))\b/i;
// Maximum number of 3-hour forecast slots to request (40 ≈ 5 days of data)
const FORECAST_ITEM_COUNT = 40;
// Precipitation probability (0-1) at or above which we consider rain "forecast" for the destination
const RAIN_PROBABILITY_THRESHOLD = 0.4;

// Shared axios configuration for Home Assistant requests
const HOME_ASSISTANT_AXIOS_CONFIG = {
  headers: {
    'User-Agent': `${APP_NAME}/${APP_VERSION} (Smart Mirror Widget)`
  },
  maxRedirects: 0,
  validateStatus: function (status) {
    return status >= 200 && status < 300; // Only accept 2xx as success
  }
};

// Warn if using default encryption key
if (!process.env.SMARTMIRROR_KEY) {
  console.warn('⚠️  [Smart Mirror] Using default encryption key. Set SMARTMIRROR_KEY environment variable for production.');
  logger.warning(logger.categories.SMART_MIRROR, 'Using default encryption key - set SMARTMIRROR_KEY for production');
} else {
  logger.info(logger.categories.SMART_MIRROR, 'Using custom SMARTMIRROR_KEY from environment');
}

// Log initialization details
logger.debug(logger.categories.SMART_MIRROR, `Config file path: ${CONFIG_FILE}`);

// Initialize the smart mirror module with server config
function init(serverConfig) {
  config = serverConfig;
  console.log('📱 [Smart Mirror] Module initialized');
  logger.info(logger.categories.SMART_MIRROR, 'Smart Mirror module initialized');
  logger.logSmartMirrorDiagnostics('Module initialization', {
    configFile: CONFIG_FILE,
    configFileExists: fs.existsSync(CONFIG_FILE),
    hasCustomEncryptionKey: !!process.env.SMARTMIRROR_KEY
  });
}

// Get default widget configuration (shared by both orientations)
function getDefaultWidgets() {
  return {
    clock: {
      enabled: true,
      area: 'top-left',
      size: 'medium',
      apiKey: '',
      location: '',
      units: 'imperial',
      calendarUrls: [],
      feedUrls: [],
      days: 5,
      additionalTimezones: []
    },
    calendar: {
      enabled: true,
      area: 'top-right',
      size: 'large',
      calendarUrls: [], // Support multiple calendar feeds (breaking change from calendarUrl string)
      apiKey: '',
      location: '',
      units: 'imperial',
      feedUrls: [],
      days: 5
    },
    weather: {
      enabled: false,
      area: 'bottom-left',
      size: 'medium',
      apiKey: '',
      location: '',
      units: 'imperial', // imperial or metric
      calendarUrls: [],
      feedUrls: [],
      days: 5
    },
    forecast: {
      enabled: false,
      area: 'bottom-center',
      size: 'large',
      apiKey: '',
      location: '',
      days: 5, // 3, 5, or 10
      units: 'imperial', // imperial or metric
      calendarUrls: [],
      feedUrls: []
    },
    news: {
      enabled: false,
      area: 'bottom-right',
      size: 'medium',
      feedUrls: [], // Support multiple RSS feeds
      apiKey: '',
      location: '',
      units: 'imperial',
      calendarUrls: [],
      days: 5,
      // Vacation region-based news
      vacationNewsEnabled: false,
      vacationNewsDaysInAdvance: 7,
      vacationNewsHeadlinesCount: 2,
      // Calendar event region-based news
      calendarNewsEnabled: false,
      calendarNewsDaysInAdvance: 2,
      calendarNewsHeadlinesCount: 2,
      // Display order of feed sections: 'main', 'vacation', 'calendar'
      newsFeedOrder: ['main', 'vacation', 'calendar']
    },
    media: {
      enabled: false,
      area: 'middle-center',
      size: 'large',
      entityIds: [], // Array of media player entity IDs (e.g., ['media_player.spotify', 'media_player.chromecast'])
      apiKey: '',
      location: '',
      units: 'imperial',
      calendarUrls: [],
      feedUrls: [],
      days: 5
    },
    vacation: {
      enabled: false,
      area: 'bottom-right',
      size: 'medium',
      apiKey: '',
      location: '',
      units: 'imperial',
      calendarUrls: [],
      feedUrls: [],
      days: 5
    },
    airQuality: {
      enabled: false,
      area: 'bottom-right',
      size: 'small',
      apiKey: '',
      location: '',
      units: 'imperial',
      highlightFavorableConditions: true, // Highlight when AQI is good and temp <= 75°F
      calendarUrls: [],
      feedUrls: [],
      days: 5
    },
    smartWidget: {
      enabled: false,
      area: 'middle-center',
      size: 'large',
      aiDisplayPublishingEnabled: false,
      // Sub-widget management
      subWidgets: [
        { type: 'rainForecast', enabled: true, priority: 1, cycleTime: 10 },
        { type: 'highHeat', enabled: true, priority: 1, cycleTime: 10, threshold: 95 },
        { type: 'tempChange', enabled: true, priority: 1, cycleTime: 10, threshold: 15 },
        { type: 'upcomingVacation', enabled: true, priority: 2, cycleTime: 10 },
        { type: 'driveTime', enabled: true, priority: 2, cycleTime: 15 },
        { type: 'homeAssistantMedia', enabled: true, priority: 3, cycleTime: 10, pauseTimeout: 15 }, // pauseTimeout in minutes; 0 = never hide
        { type: 'homeAssistantBattery', enabled: true, priority: 3, cycleTime: 15, trackedDevices: [], haRefreshInterval: DEFAULT_HA_REFRESH_INTERVAL_MS },
        { type: 'party', enabled: true, priority: 4, cycleTime: 10 },
        { type: 'medications', enabled: false, priority: 4, cycleTime: 12, selectedUserIds: [], hideDuringParties: false, hideDuringVacations: false },
        { type: 'aiDisplay', enabled: false, priority: 5, cycleTime: 15 },
        { type: 'spacexLaunch', enabled: true, priority: 5, cycleTime: 12, displayThresholdDays: 7, highlightThresholdHours: 24 },
        {
          type: 'qrCodes',
          enabled: false,
          priority: 6,
          cycleTime: 30,
          wifi1Label: '',
          wifi1Ssid: '',
          wifi1Password: '',
          wifi1Security: 'WPA',
          wifi2Label: '',
          wifi2Ssid: '',
          wifi2Password: '',
          wifi2Security: 'WPA',
          link1Label: '',
          link1Url: '',
          link2Label: '',
          link2Url: ''
        }
      ],
      // Display settings
      displayMode: 'cycle', // 'cycle', 'simultaneous', 'priority', or 'adaptive'
      cycleSpeed: 10, // seconds between cycles
      simultaneousMax: 2, // max sub-widgets to show at once in simultaneous mode
      // Adaptive mode settings
      adaptiveStackThreshold: 'medium', // 'small', 'medium', or 'large' - max size to stack (larger widgets cycle)
      // Shared configuration for sub-widgets
      apiKey: '', // For weather API (rain forecast)
      location: '', // For weather location
      units: 'imperial',
      entityIds: [], // Media player entity IDs
      homeAddress: ''   // Starting address for drive-time calculations
    }
  };
}

// Get default layout configuration for portrait orientation
// Portrait uses finer vertical granularity (4 cols × 6 rows)
function getDefaultPortraitLayout() {
  return {
    clock: { x: 0, y: 0, width: 2, height: 2 },
    calendar: { x: 2, y: 0, width: 2, height: 4 },
    weather: { x: 0, y: 2, width: 2, height: 2 },
    forecast: { x: 0, y: 4, width: 4, height: 2 },
    news: { x: 2, y: 2, width: 2, height: 2 },
    media: { x: 0, y: 4, width: 4, height: 2 },
    vacation: { x: 2, y: 4, width: 2, height: 2 },
    airQuality: { x: 0, y: 4, width: 1, height: 1 },
    smartWidget: { x: 0, y: 2, width: 4, height: 2 }
  };
}

// Get default layout configuration for landscape orientation
// Landscape uses finer horizontal granularity (8 cols × 4 rows)
function getDefaultLandscapeLayout() {
  return {
    clock: { x: 0, y: 0, width: 2, height: 1 },
    calendar: { x: 2, y: 0, width: 4, height: 3 },
    weather: { x: 6, y: 0, width: 2, height: 1 },
    airQuality: { x: 6, y: 1, width: 1, height: 1 },
    news: { x: 0, y: 1, width: 2, height: 2 },
    forecast: { x: 0, y: 3, width: 8, height: 1 },
    media: { x: 6, y: 1, width: 2, height: 2 },
    vacation: { x: 6, y: 3, width: 2, height: 1 },
    smartWidget: { x: 2, y: 1, width: 4, height: 2 }
  };
}

// Get default smart mirror configuration
function getDefaultConfig() {
  return {
    enabled: false,
    widgets: getDefaultWidgets(),
    layouts: {
      portrait: getDefaultPortraitLayout(),
      landscape: getDefaultLandscapeLayout()
    },
    gridSize: {
      portrait: {
        columns: 4,
        rows: 6  // Finer vertical granularity for portrait
      },
      landscape: {
        columns: 8,  // Finer horizontal granularity for landscape
        rows: 4
      }
    },
    theme: 'dark',
    refreshInterval: 60000, // 1 minute
    calendarCacheTTL: DEFAULT_CALENDAR_CACHE_TTL, // 10 minutes - cache duration for calendar feeds
    autoThemeSwitch: {
      portrait: {
        enabled: false,
        latitude: null,
        longitude: null,
        timezone: 'America/New_York'
      },
      landscape: {
        enabled: false,
        latitude: null,
        longitude: null,
        timezone: 'America/New_York'
      }
    },
    flightApi: {
      provider: 'aviationstack',
      apiKey: '',
      enabled: false,
      monthlyLimit: 100
    },
    tomtomApiKey: '', // For drive-time sub-widget (TomTom Routing & Search API)
    calendarEventFilters: {
      enabled: false,
      rules: []
      // Each rule structure:
      // {
      //   id: 'unique-id',
      //   keywords: ['keyword1', 'keyword2'],  // Case-insensitive keywords to match
      //   action: 'hide' | 'replace',          // Action to take when matched
      //   replacementTitle: 'New Title',       // Used when action is 'replace'
      //   replacementDescription: 'New Desc'   // Used when action is 'replace'
      // }
    }
  };
}

// Calculate sunrise and sunset times for a given date and location
// Note: timezone is not used in calculation as SunCalc returns times based on the date object's timezone
// The timezone is stored in config for display/reference purposes only
function calculateSunTimes(latitude, longitude, timezone, date = new Date()) {
  if (!latitude || !longitude) {
    logger.warning(logger.categories.SMART_MIRROR, 'Cannot calculate sun times: latitude or longitude not provided');
    return null;
  }

  try {
    // Get sun times for the location
    // SunCalc returns Date objects in the timezone of the input date
    const times = SunCalc.getTimes(date, latitude, longitude);
    
    logger.debug(logger.categories.SMART_MIRROR, `Sun times calculated for lat=${latitude}, lon=${longitude}, tz=${timezone || 'system'}: sunrise=${times.sunrise}, sunset=${times.sunset}`);
    
    return {
      sunrise: times.sunrise,
      sunset: times.sunset,
      sunriseISO: times.sunrise.toISOString(),
      sunsetISO: times.sunset.toISOString()
    };
  } catch (err) {
    logger.error(logger.categories.SMART_MIRROR, `Error calculating sun times: ${err.message}`);
    return null;
  }
}

// Calculate theme based on current time and sunrise/sunset times
// Light theme: 30 minutes before sunrise to 30 minutes after sunset
// Dark theme: all other times
function calculateCurrentTheme(autoThemeConfig, manualTheme = 'dark') {
  // If auto theme switching is disabled, return manual theme
  if (!autoThemeConfig || !autoThemeConfig.enabled) {
    logger.debug(logger.categories.SMART_MIRROR, `Auto theme disabled, using manual theme: ${manualTheme}`);
    return {
      theme: manualTheme,
      autoMode: false,
      nextSwitch: null,
      sunTimes: null
    };
  }

  // Validate coordinates
  if (!autoThemeConfig.latitude || !autoThemeConfig.longitude) {
    logger.warning(logger.categories.SMART_MIRROR, 'Auto theme enabled but location not configured, using manual theme');
    return {
      theme: manualTheme,
      autoMode: false,
      error: 'Location not configured',
      nextSwitch: null,
      sunTimes: null
    };
  }

  try {
    const now = new Date();
    const sunTimes = calculateSunTimes(autoThemeConfig.latitude, autoThemeConfig.longitude, autoThemeConfig.timezone, now);
    
    if (!sunTimes) {
      logger.error(logger.categories.SMART_MIRROR, 'Failed to calculate sun times');
      return {
        theme: manualTheme,
        autoMode: false,
        error: 'Failed to calculate sun times',
        nextSwitch: null,
        sunTimes: null
      };
    }

    // Apply 30-minute buffers
    const BUFFER_MS = 30 * 60 * 1000; // 30 minutes in milliseconds
    const lightStart = new Date(sunTimes.sunrise.getTime() - BUFFER_MS);
    const lightEnd = new Date(sunTimes.sunset.getTime() + BUFFER_MS);

    // Determine current theme
    const currentTheme = (now >= lightStart && now <= lightEnd) ? 'light' : 'dark';
    
    // Calculate next switch time
    let nextSwitch;
    if (currentTheme === 'light') {
      // Currently light, next switch is to dark (30min after sunset)
      nextSwitch = lightEnd;
    } else if (now < lightStart) {
      // Before light period starts, next switch is to light (30min before sunrise)
      nextSwitch = lightStart;
    } else {
      // After light period ends, next switch is tomorrow's light start
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowSunTimes = calculateSunTimes(autoThemeConfig.latitude, autoThemeConfig.longitude, autoThemeConfig.timezone, tomorrow);
      if (tomorrowSunTimes) {
        nextSwitch = new Date(tomorrowSunTimes.sunrise.getTime() - BUFFER_MS);
      } else {
        nextSwitch = null;
      }
    }

    logger.info(logger.categories.SMART_MIRROR, `Auto theme calculated: ${currentTheme} (next switch: ${nextSwitch ? nextSwitch.toISOString() : 'unknown'})`);
    
    return {
      theme: currentTheme,
      autoMode: true,
      nextSwitch: nextSwitch ? nextSwitch.toISOString() : null,
      sunTimes: {
        sunrise: sunTimes.sunriseISO,
        sunset: sunTimes.sunsetISO,
        lightStart: lightStart.toISOString(),
        lightEnd: lightEnd.toISOString()
      }
    };
  } catch (err) {
    logger.error(logger.categories.SMART_MIRROR, `Error in calculateCurrentTheme: ${err.message}`);
    return {
      theme: manualTheme,
      autoMode: false,
      error: err.message,
      nextSwitch: null,
      sunTimes: null
    };
  }
}

// Helper function to scale widget position to new grid size
function scaleWidgetPosition(position, oldGridSize, newGridSize) {
  // Calculate scale factors
  const scaleX = newGridSize.columns / oldGridSize.columns;
  const scaleY = newGridSize.rows / oldGridSize.rows;
  
  // Use floor for position to avoid exceeding grid bounds
  // Use max(1, round) for size to ensure at least 1 cell
  const newX = Math.floor(position.x * scaleX);
  const newY = Math.floor(position.y * scaleY);
  const newWidth = Math.max(1, Math.round(position.width * scaleX));
  const newHeight = Math.max(1, Math.round(position.height * scaleY));
  
  // Ensure widget doesn't exceed grid bounds
  return {
    x: Math.min(newX, newGridSize.columns - 1),
    y: Math.min(newY, newGridSize.rows - 1),
    width: Math.min(newWidth, newGridSize.columns - newX),
    height: Math.min(newHeight, newGridSize.rows - newY)
  };
}

// Migrate old config format to new dual-layout format
function migrateConfig(oldConfig) {
  // Check if config already has layouts structure
  if (oldConfig.layouts) {
    // Check if gridSize needs migration from single object to per-orientation
    if (oldConfig.gridSize && !oldConfig.gridSize.portrait && !oldConfig.gridSize.landscape) {
      logger.info(logger.categories.SMART_MIRROR, 'Migrating gridSize to per-orientation format');
      
      const oldGridSize = oldConfig.gridSize;
      const defaultConfig = getDefaultConfig();
      const newPortraitGridSize = defaultConfig.gridSize.portrait;
      const newLandscapeGridSize = defaultConfig.gridSize.landscape;
      
      // Scale existing layouts to new grid sizes
      const scaledPortraitLayout = {};
      const scaledLandscapeLayout = {};
      
      Object.keys(oldConfig.layouts.portrait || {}).forEach(widgetKey => {
        scaledPortraitLayout[widgetKey] = scaleWidgetPosition(
          oldConfig.layouts.portrait[widgetKey],
          oldGridSize,
          newPortraitGridSize
        );
      });
      
      Object.keys(oldConfig.layouts.landscape || {}).forEach(widgetKey => {
        scaledLandscapeLayout[widgetKey] = scaleWidgetPosition(
          oldConfig.layouts.landscape[widgetKey],
          oldGridSize,
          newLandscapeGridSize
        );
      });
      
      return {
        ...oldConfig,
        gridSize: {
          portrait: newPortraitGridSize,
          landscape: newLandscapeGridSize
        },
        layouts: {
          portrait: scaledPortraitLayout,
          landscape: scaledLandscapeLayout
        }
      };
    }
    
    // Already in new format - but check for missing widgets
    const defaultWidgets = getDefaultWidgets();
    const defaultPortrait = getDefaultPortraitLayout();
    const defaultLandscape = getDefaultLandscapeLayout();
    
    let needsUpdate = false;
    const updatedWidgets = { ...oldConfig.widgets };
    const updatedPortrait = { ...(oldConfig.layouts.portrait || {}) };
    const updatedLandscape = { ...(oldConfig.layouts.landscape || {}) };
    
    // Add any missing widgets with defaults
    Object.keys(defaultWidgets).forEach(widgetKey => {
      if (!updatedWidgets[widgetKey]) {
        logger.info(logger.categories.SMART_MIRROR, `Adding missing widget: ${widgetKey}`);
        updatedWidgets[widgetKey] = defaultWidgets[widgetKey];
        updatedPortrait[widgetKey] = defaultPortrait[widgetKey];
        updatedLandscape[widgetKey] = defaultLandscape[widgetKey];
        needsUpdate = true;
      }
    });

    const existingSmartSubWidgets = updatedWidgets.smartWidget?.subWidgets;
    const defaultSmartSubWidgets = defaultWidgets.smartWidget?.subWidgets;
    if (Array.isArray(existingSmartSubWidgets) && Array.isArray(defaultSmartSubWidgets)) {
      const existingByType = new Map(
        existingSmartSubWidgets
          .filter(subWidget => subWidget && subWidget.type)
          .map(subWidget => [subWidget.type, subWidget])
      );
      const mergedSubWidgets = [];

      defaultSmartSubWidgets.forEach(defaultSubWidget => {
        const existingSubWidget = existingByType.get(defaultSubWidget.type);
        if (existingSubWidget) {
          mergedSubWidgets.push({ ...defaultSubWidget, ...existingSubWidget });
          existingByType.delete(defaultSubWidget.type);
        } else {
          logger.info(
            logger.categories.SMART_MIRROR,
            `Adding missing smart widget sub-widget: ${defaultSubWidget.type}`
          );
          mergedSubWidgets.push(defaultSubWidget);
          needsUpdate = true;
        }
      });

      if (existingByType.size > 0) {
        mergedSubWidgets.push(...existingByType.values());
      }

      const subWidgetsChanged = mergedSubWidgets.length !== existingSmartSubWidgets.length ||
        mergedSubWidgets.some((subWidget, index) =>
          JSON.stringify(subWidget) !== JSON.stringify(existingSmartSubWidgets[index])
        );

      if (subWidgetsChanged) {
        updatedWidgets.smartWidget = {
          ...updatedWidgets.smartWidget,
          subWidgets: mergedSubWidgets
        };
        needsUpdate = true;
      }
    }
    
    if (needsUpdate) {
      return {
        ...oldConfig,
        widgets: updatedWidgets,
        layouts: {
          portrait: updatedPortrait,
          landscape: updatedLandscape
        }
      };
    }
    
    // Check if autoThemeSwitch is missing and add it
    if (!oldConfig.autoThemeSwitch) {
      logger.info(logger.categories.SMART_MIRROR, 'Adding missing autoThemeSwitch configuration');
      return {
        ...oldConfig,
        autoThemeSwitch: getDefaultConfig().autoThemeSwitch
      };
    }
    
    // Migrate TomTom API key from widgets.smartWidget to top-level if needed
    if (!oldConfig.tomtomApiKey && oldConfig.widgets?.smartWidget?.tomtomApiKey) {
      logger.info(logger.categories.SMART_MIRROR, 'Migrating TomTom API key to top-level configuration');
      const { tomtomApiKey, ...smartWidgetWithoutKey } = oldConfig.widgets.smartWidget;
      return {
        ...oldConfig,
        tomtomApiKey,
        widgets: {
          ...oldConfig.widgets,
          smartWidget: smartWidgetWithoutKey
        }
      };
    }

    // Migrate homeAssistantBattery sub-widget: preserve existing friendlyName as groupName override
    // and add missing haRefreshInterval
    {
      const subWidgets = oldConfig.widgets?.smartWidget?.subWidgets;
      if (Array.isArray(subWidgets)) {
        const batteryIdx = subWidgets.findIndex(sw => sw.type === 'homeAssistantBattery');
        if (batteryIdx !== -1) {
          const battery = subWidgets[batteryIdx];
          let changed = false;
          const updatedDevices = (battery.trackedDevices || []).map(device => {
            // Migrate non-empty friendlyName to groupName if groupName not yet set,
            // so existing custom names are preserved as explicit overrides.
            if (device.friendlyName && !device.groupName) {
              changed = true;
              return { ...device, groupName: device.friendlyName, friendlyName: '' };
            }
            return device;
          });
          const needsRefreshInterval = battery.haRefreshInterval === undefined || battery.haRefreshInterval === null;
          if (changed || needsRefreshInterval) {
            logger.info(logger.categories.SMART_MIRROR,
              'Migrating homeAssistantBattery sub-widget (groupName/haRefreshInterval)');
            const updatedSubWidgets = [...subWidgets];
            updatedSubWidgets[batteryIdx] = {
              ...battery,
              trackedDevices: changed ? updatedDevices : battery.trackedDevices,
              haRefreshInterval: needsRefreshInterval ? DEFAULT_HA_REFRESH_INTERVAL_MS : battery.haRefreshInterval
            };
            return {
              ...oldConfig,
              widgets: {
                ...oldConfig.widgets,
                smartWidget: {
                  ...oldConfig.widgets.smartWidget,
                  subWidgets: updatedSubWidgets
                }
              }
            };
          }
        }
      }
    }

    // Already in new format
    return oldConfig;
  }
  
  logger.info(logger.categories.SMART_MIRROR, 'Migrating config to dual-layout format');
  
  // Determine old grid size
  const oldGridSize = oldConfig.gridSize || { columns: 4, rows: 3 };
  const defaultConfig = getDefaultConfig();
  const newPortraitGridSize = defaultConfig.gridSize.portrait;
  const newLandscapeGridSize = defaultConfig.gridSize.landscape;
  
  const migratedConfig = {
    enabled: oldConfig.enabled,
    theme: oldConfig.theme || 'dark',
    gridSize: {
      portrait: newPortraitGridSize,
      landscape: newLandscapeGridSize
    },
    refreshInterval: oldConfig.refreshInterval || 60000,
    autoThemeSwitch: oldConfig.autoThemeSwitch || defaultConfig.autoThemeSwitch,
    widgets: {},
    layouts: {
      portrait: {},
      landscape: {}
    }
  };
  
  // Migrate widgets and extract gridPosition to layouts
  if (oldConfig.widgets) {
    Object.keys(oldConfig.widgets).forEach(widgetKey => {
      const oldWidget = oldConfig.widgets[widgetKey];
      
      // Copy widget properties (without gridPosition)
      migratedConfig.widgets[widgetKey] = {
        enabled: oldWidget.enabled,
        area: oldWidget.area,
        size: oldWidget.size
      };
      
      // Copy widget-specific properties
      if (widgetKey === 'calendar' && oldWidget.calendarUrls) {
        migratedConfig.widgets[widgetKey].calendarUrls = oldWidget.calendarUrls;
      }
      if ((widgetKey === 'weather' || widgetKey === 'forecast') && oldWidget.location) {
        migratedConfig.widgets[widgetKey].location = oldWidget.location;
        migratedConfig.widgets[widgetKey].apiKey = oldWidget.apiKey || '';
        migratedConfig.widgets[widgetKey].units = oldWidget.units || 'imperial';
      }
      if (widgetKey === 'forecast' && oldWidget.days) {
        migratedConfig.widgets[widgetKey].days = oldWidget.days;
      }
      if (widgetKey === 'news' && oldWidget.feedUrls) {
        migratedConfig.widgets[widgetKey].feedUrls = oldWidget.feedUrls;
      }
      
      // Migrate gridPosition to layouts with scaling
      if (oldWidget.gridPosition) {
        // Scale position for portrait
        migratedConfig.layouts.portrait[widgetKey] = scaleWidgetPosition(
          oldWidget.gridPosition,
          oldGridSize,
          newPortraitGridSize
        );
        // Scale position for landscape  
        migratedConfig.layouts.landscape[widgetKey] = scaleWidgetPosition(
          oldWidget.gridPosition,
          oldGridSize,
          newLandscapeGridSize
        );
      } else {
        // Use defaults if gridPosition doesn't exist
        const defaultPortrait = getDefaultPortraitLayout();
        const defaultLandscape = getDefaultLandscapeLayout();
        migratedConfig.layouts.portrait[widgetKey] = defaultPortrait[widgetKey] || { x: 0, y: 0, width: 1, height: 1 };
        migratedConfig.layouts.landscape[widgetKey] = defaultLandscape[widgetKey] || { x: 0, y: 0, width: 1, height: 1 };
      }
    });
  }
  
  // Fill in any missing widgets with defaults
  const defaultWidgets = getDefaultWidgets();
  const defaultPortrait = getDefaultPortraitLayout();
  const defaultLandscape = getDefaultLandscapeLayout();
  
  Object.keys(defaultWidgets).forEach(widgetKey => {
    if (!migratedConfig.widgets[widgetKey]) {
      migratedConfig.widgets[widgetKey] = defaultWidgets[widgetKey];
      migratedConfig.layouts.portrait[widgetKey] = defaultPortrait[widgetKey];
      migratedConfig.layouts.landscape[widgetKey] = defaultLandscape[widgetKey];
    }
  });
  
  logger.success(logger.categories.SMART_MIRROR, 'Config migration completed');
  return migratedConfig;
}

// Encrypt data
function encrypt(text) {
  try {
    logger.debug(logger.categories.SMART_MIRROR, 'Encrypting configuration data');
    const key = crypto.createHash('sha256').update(ENCRYPTION_KEY).digest();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    logger.debug(logger.categories.SMART_MIRROR, `Encryption successful (data length: ${text.length} bytes)`);
    return iv.toString('hex') + ':' + encrypted;
  } catch (err) {
    console.error('❌ [Smart Mirror] Encryption error:', err.message);
    logger.error(logger.categories.SMART_MIRROR, `Encryption failed: ${err.message}`);
    return null;
  }
}

// Decrypt data
function decrypt(text) {
  try {
    logger.debug(logger.categories.SMART_MIRROR, 'Decrypting configuration data');
    const key = crypto.createHash('sha256').update(ENCRYPTION_KEY).digest();
    const parts = text.split(':');
    const iv = Buffer.from(parts.shift(), 'hex');
    const encryptedText = parts.join(':');
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    logger.debug(logger.categories.SMART_MIRROR, `Decryption successful (data length: ${decrypted.length} bytes)`);
    return decrypted;
  } catch (err) {
    console.error('❌ [Smart Mirror] Decryption error:', err.message);
    logger.error(logger.categories.SMART_MIRROR, `Decryption failed: ${err.message}`);
    return null;
  }
}

// Load configuration from encrypted file
function loadConfig() {
  logger.debug(logger.categories.SMART_MIRROR, `Loading configuration from: ${CONFIG_FILE}`);
  
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      logger.info(logger.categories.SMART_MIRROR, 'Configuration file found, reading encrypted data');
      const encryptedData = fs.readFileSync(CONFIG_FILE, 'utf8');
      logger.debug(logger.categories.SMART_MIRROR, `Read ${encryptedData.length} bytes of encrypted data`);
      
      const decryptedData = decrypt(encryptedData);
      if (decryptedData) {
        const rawConfig = JSON.parse(decryptedData);
        // Migrate old config format to new dual-layout format
        const loadedConfig = migrateConfig(rawConfig);
        console.log('📱 [Smart Mirror] Configuration loaded from file');
        logger.success(logger.categories.SMART_MIRROR, `Configuration loaded successfully (enabled: ${loadedConfig.enabled})`);
        logger.logSmartMirrorDiagnostics('Config loaded from file', {
          configFile: CONFIG_FILE,
          enabled: loadedConfig.enabled,
          theme: loadedConfig.theme,
          widgetCount: Object.keys(loadedConfig.widgets || {}).length,
          enabledWidgets: Object.keys(loadedConfig.widgets || {}).filter(k => loadedConfig.widgets[k]?.enabled),
          hasLayouts: !!(loadedConfig.layouts)
        });
        return loadedConfig;
      } else {
        logger.error(logger.categories.SMART_MIRROR, 'Failed to decrypt configuration data');
      }
    } else {
      logger.warning(logger.categories.SMART_MIRROR, `Configuration file does not exist: ${CONFIG_FILE}`);
    }
  } catch (err) {
    console.error('❌ [Smart Mirror] Error loading config:', err.message);
    logger.error(logger.categories.SMART_MIRROR, `Error loading config: ${err.message} (stack: ${err.stack})`);
  }
  
  // Return default config if file doesn't exist or can't be loaded
  console.log('📱 [Smart Mirror] Using default configuration');
  logger.info(logger.categories.SMART_MIRROR, 'Falling back to default configuration');
  return getDefaultConfig();
}

// Save configuration to encrypted file
function saveConfig(newConfig) {
  logger.info(logger.categories.SMART_MIRROR, `Saving configuration to: ${CONFIG_FILE}`);
  logger.logSmartMirrorDiagnostics('Config save requested', {
    enabled: newConfig.enabled,
    theme: newConfig.theme,
    widgetCount: Object.keys(newConfig.widgets || {}).length
  });
  
  try {
    // Ensure config directory exists
    const configDir = path.dirname(CONFIG_FILE);
    if (!fs.existsSync(configDir)) {
      logger.info(logger.categories.SMART_MIRROR, `Creating config directory: ${configDir}`);
      fs.mkdirSync(configDir, { recursive: true });
    }
    
    // Load existing config to preserve API keys if not provided
    const existingConfig = loadConfig();
    
    // Migrate and validate config structure
    const migratedConfig = migrateConfig(newConfig);
    const defaultConfig = getDefaultConfig();
    
    const configToSave = {
      ...defaultConfig,
      ...migratedConfig,
      widgets: {
        ...defaultConfig.widgets,
        ...(migratedConfig.widgets || {})
      },
      layouts: {
        portrait: {
          ...defaultConfig.layouts.portrait,
          ...(migratedConfig.layouts?.portrait || {})
        },
        landscape: {
          ...defaultConfig.layouts.landscape,
          ...(migratedConfig.layouts?.landscape || {})
        }
      }
    };
    
    // Preserve API keys for weather and forecast widgets if not provided in new config
    const widgetsToPreserve = ['weather', 'forecast'];
    widgetsToPreserve.forEach(widgetKey => {
      if (configToSave.widgets[widgetKey]) {
        if (!configToSave.widgets[widgetKey].apiKey && existingConfig.widgets?.[widgetKey]?.apiKey) {
          logger.info(logger.categories.SMART_MIRROR, `Preserving existing ${widgetKey} API key`);
          configToSave.widgets[widgetKey].apiKey = existingConfig.widgets[widgetKey].apiKey;
        }
      }
    });
    
    // Preserve flight API configuration by merging with existing settings
    // This ensures API key and other settings are retained when saving
    if (existingConfig.flightApi) {
      configToSave.flightApi = {
        ...existingConfig.flightApi,
        ...configToSave.flightApi
      };
      
      // Explicitly preserve API key if not provided in new config
      if (!configToSave.flightApi.apiKey && existingConfig.flightApi.apiKey) {
        logger.info(logger.categories.SMART_MIRROR, 'Preserving existing flight API key');
        configToSave.flightApi.apiKey = existingConfig.flightApi.apiKey;
      }
      
      logger.debug(logger.categories.SMART_MIRROR, 'Merged flight API configuration with existing settings');
    }
    
    // Preserve top-level TomTom API key if not provided in new config (empty string or undefined)
    // Also migrate from the legacy widgets.smartWidget.tomtomApiKey location on first save
    if (!configToSave.tomtomApiKey) {
      if (existingConfig.tomtomApiKey) {
        logger.info(logger.categories.SMART_MIRROR, 'Preserving existing TomTom API key');
        configToSave.tomtomApiKey = existingConfig.tomtomApiKey;
      } else if (existingConfig.widgets?.smartWidget?.tomtomApiKey) {
        logger.info(logger.categories.SMART_MIRROR, 'Migrating TomTom API key from smartWidget to top-level');
        configToSave.tomtomApiKey = existingConfig.widgets.smartWidget.tomtomApiKey;
      }
    }
    
    logger.debug(logger.categories.SMART_MIRROR, `Merged configuration with defaults`);
    
    const jsonData = JSON.stringify(configToSave, null, 2);
    logger.debug(logger.categories.SMART_MIRROR, `Serialized config to JSON (${jsonData.length} bytes)`);
    
    const encryptedData = encrypt(jsonData);
    
    if (encryptedData) {
      fs.writeFileSync(CONFIG_FILE, encryptedData, 'utf8');
      console.log('✅ [Smart Mirror] Configuration saved successfully');
      logger.success(logger.categories.SMART_MIRROR, `Configuration saved successfully to ${CONFIG_FILE}`);
      logger.logSmartMirrorDiagnostics('Config saved', {
        configFile: CONFIG_FILE,
        fileSize: encryptedData.length,
        enabled: configToSave.enabled,
        enabledWidgets: Object.keys(configToSave.widgets || {}).filter(k => configToSave.widgets[k]?.enabled)
      });
      return { success: true, config: configToSave };
    } else {
      throw new Error('Failed to encrypt configuration');
    }
  } catch (err) {
    console.error('❌ [Smart Mirror] Error saving config:', err.message);
    logger.error(logger.categories.SMART_MIRROR, `Error saving config: ${err.message} (stack: ${err.stack})`);
    return { success: false, error: err.message };
  }
}

// Get sanitized config for public API (removes sensitive data)
// orientation parameter: 'portrait', 'landscape', or undefined (returns both)
function getPublicConfig(orientation = null) {
  logger.debug(logger.categories.SMART_MIRROR, `Getting public configuration (sanitized, orientation: ${orientation || 'all'})`);
  const fullConfig = loadConfig();
  
  // Remove sensitive data like API keys
  const publicConfig = {
    enabled: fullConfig.enabled,
    theme: fullConfig.theme,
    gridSize: fullConfig.gridSize,
    refreshInterval: fullConfig.refreshInterval,
    calendarCacheTTL: fullConfig.calendarCacheTTL || DEFAULT_CALENDAR_CACHE_TTL,
    widgets: {}
  };
  
  // Add layouts based on orientation parameter
  if (orientation === 'portrait' && fullConfig.layouts?.portrait) {
    publicConfig.layouts = { portrait: fullConfig.layouts.portrait };
  } else if (orientation === 'landscape' && fullConfig.layouts?.landscape) {
    publicConfig.layouts = { landscape: fullConfig.layouts.landscape };
  } else {
    // Return both layouts if orientation not specified
    publicConfig.layouts = fullConfig.layouts || {
      portrait: getDefaultPortraitLayout(),
      landscape: getDefaultLandscapeLayout()
    };
  }
  
  // Add auto theme switch configuration (sanitized)
  if (fullConfig.autoThemeSwitch) {
    publicConfig.autoThemeSwitch = {};
    
    if (orientation === 'portrait' && fullConfig.autoThemeSwitch.portrait) {
      publicConfig.autoThemeSwitch.portrait = {
        enabled: fullConfig.autoThemeSwitch.portrait.enabled,
        latitude: fullConfig.autoThemeSwitch.portrait.latitude,
        longitude: fullConfig.autoThemeSwitch.portrait.longitude,
        timezone: fullConfig.autoThemeSwitch.portrait.timezone
      };
    } else if (orientation === 'landscape' && fullConfig.autoThemeSwitch.landscape) {
      publicConfig.autoThemeSwitch.landscape = {
        enabled: fullConfig.autoThemeSwitch.landscape.enabled,
        latitude: fullConfig.autoThemeSwitch.landscape.latitude,
        longitude: fullConfig.autoThemeSwitch.landscape.longitude,
        timezone: fullConfig.autoThemeSwitch.landscape.timezone
      };
    } else {
      // Return both if orientation not specified
      publicConfig.autoThemeSwitch = {
        portrait: fullConfig.autoThemeSwitch.portrait || getDefaultConfig().autoThemeSwitch.portrait,
        landscape: fullConfig.autoThemeSwitch.landscape || getDefaultConfig().autoThemeSwitch.landscape
      };
    }
  }
  
  // Calculate current theme based on orientation
  if (orientation && fullConfig.autoThemeSwitch && fullConfig.autoThemeSwitch[orientation]) {
    const themeInfo = calculateCurrentTheme(fullConfig.autoThemeSwitch[orientation], 'dark');
    publicConfig.calculatedTheme = themeInfo.theme;
    publicConfig.themeInfo = themeInfo;
  }
  
  // Sanitize widgets - remove API keys and other sensitive data
  Object.keys(fullConfig.widgets).forEach(widgetKey => {
    const widget = fullConfig.widgets[widgetKey];
    publicConfig.widgets[widgetKey] = {
      enabled: widget.enabled,
      area: widget.area,
      size: widget.size
    };
    
    // Add non-sensitive widget-specific data
    if (widgetKey === 'smartWidget') {
      publicConfig.widgets[widgetKey].aiDisplayPollingEnabled = widget.aiDisplayPublishingEnabled === true ||
        (Array.isArray(widget.subWidgets) && widget.subWidgets.some(sw => sw?.type === 'aiDisplay' && sw.enabled === true));
    }
    if (widgetKey === 'calendar' && widget.calendarUrls) {
      publicConfig.widgets[widgetKey].calendarUrls = widget.calendarUrls;
    }
    if (widgetKey === 'clock' && widget.additionalTimezones) {
      publicConfig.widgets[widgetKey].additionalTimezones = widget.additionalTimezones;
    }
    if (widgetKey === 'weather' && widget.location) {
      publicConfig.widgets[widgetKey].location = widget.location;
      publicConfig.widgets[widgetKey].units = widget.units || 'imperial';
      // Don't include API key
    }
    if (widgetKey === 'forecast') {
      publicConfig.widgets[widgetKey].location = widget.location;
      publicConfig.widgets[widgetKey].days = widget.days || 5;
      publicConfig.widgets[widgetKey].units = widget.units || 'imperial';
      // Don't include API key
    }
    if (widgetKey === 'news' && widget.feedUrls) {
      publicConfig.widgets[widgetKey].feedUrls = widget.feedUrls;
      publicConfig.widgets[widgetKey].vacationNewsEnabled = widget.vacationNewsEnabled || false;
      publicConfig.widgets[widgetKey].calendarNewsEnabled = widget.calendarNewsEnabled || false;
      publicConfig.widgets[widgetKey].newsFeedOrder = widget.newsFeedOrder || ['main', 'vacation', 'calendar'];
    }
  });
  
  logger.info(logger.categories.SMART_MIRROR, `Public config generated (API keys removed, orientation: ${orientation || 'all'})`);
  return publicConfig;
}

/**
 * Helper function to extract string value from iCal properties
 * node-ical can return properties as either strings or objects with a 'val' property
 * This is particularly common with holiday calendars
 */
function _extractICalStringValue(property) {
  if (!property) return '';
  if (typeof property === 'string') return property;
  if (typeof property === 'object' && property.val) return String(property.val);
  if (typeof property === 'object') {
    // Some implementations use 'value' instead of 'val'
    if (property.value !== undefined) return String(property.value);
    // If it's an object but we can't extract a value, return empty string to avoid [object Object]
    logger.warning(logger.categories.SMART_MIRROR, `Unexpected iCal property format (event may display incorrectly): ${JSON.stringify(property)}`);
    return '';
  }
  return String(property);
}

/**
 * Apply keyword-based filters to calendar events
 * @param {Array} events - Array of calendar events
 * @param {Object} filterConfig - Filter configuration from config
 * @returns {Array} - Filtered/modified events
 */
function _applyEventFilters(events, filterConfig) {
  // If filtering is disabled or no rules, return events unchanged
  if (!filterConfig || !filterConfig.enabled || !filterConfig.rules || filterConfig.rules.length === 0) {
    return events;
  }
  
  logger.debug(logger.categories.SMART_MIRROR, `Applying ${filterConfig.rules.length} event filter rules`);
  
  const filteredEvents = [];
  const groupedEvents = new Map();
  let originalOrder = 0;
  let hiddenCount = 0;
  const MAX_GROUPED_EVENT_DATES = 3;

  function formatGroupedEventDate(dateValue) {
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) {
      return '';
    }

    return date.toLocaleDateString('en-US', {
      month: 'numeric',
      day: 'numeric'
    });
  }
  
  for (const event of events) {
    let shouldHide = false;
    let modifiedEvent = { ...event, _originalOrder: originalOrder++, _wasModified: false };
    let groupingKey = null;
    
    // Check each filter rule
    for (const rule of filterConfig.rules) {
      if (!rule.keywords || rule.keywords.length === 0) continue;
      
      // Check if any keyword matches the title or description (case-insensitive)
      const titleLower = (event.title || '').toLowerCase();
      const descriptionLower = (event.description || '').toLowerCase();
      
      const hasMatch = rule.keywords.some(keyword => {
        const keywordLower = keyword.toLowerCase();
        return titleLower.includes(keywordLower) || descriptionLower.includes(keywordLower);
      });
      
      if (hasMatch) {
        logger.debug(logger.categories.SMART_MIRROR, `Event "${event.title}" matched filter rule with keywords: ${rule.keywords.join(', ')}`);
        
        if (rule.action === 'hide') {
          shouldHide = true;
          hiddenCount++;
          logger.debug(logger.categories.SMART_MIRROR, `Hiding event: "${event.title}"`);
          break; // No need to check more rules if we're hiding
        } else if (rule.action === 'replace') {
          // Replace title and/or description if provided
          if (rule.replacementTitle) {
            modifiedEvent.title = rule.replacementTitle;
            groupingKey = rule.replacementTitle;
            modifiedEvent._wasModified = true;
            logger.debug(logger.categories.SMART_MIRROR, `Replaced title: "${event.title}" -> "${rule.replacementTitle}"`);
          }
          if (rule.replacementDescription !== undefined) {
            modifiedEvent.description = rule.replacementDescription;
            modifiedEvent._wasModified = true;
            logger.debug(logger.categories.SMART_MIRROR, `Replaced description for event: "${event.title}"`);
          }
          // Continue checking other rules in case we also want to hide
        }
      }
    }
    
    // Add event to result if not hidden
    if (!shouldHide) {
      if (groupingKey) {
        if (!groupedEvents.has(groupingKey)) {
          groupedEvents.set(groupingKey, []);
        }
        groupedEvents.get(groupingKey).push(modifiedEvent);
      } else {
        filteredEvents.push(modifiedEvent);
      }
    }
  }
  
  let groupedCount = 0;
  for (const groupedMatches of groupedEvents.values()) {
    groupedMatches.sort((a, b) => {
      const startDiff = new Date(a.start) - new Date(b.start);
      if (startDiff !== 0) {
        return startDiff;
      }

      return (a._originalOrder || 0) - (b._originalOrder || 0);
    });

    if (groupedMatches.length === 1) {
      filteredEvents.push(groupedMatches[0]);
      continue;
    }

    groupedCount++;

    const summaryDates = groupedMatches
      .slice(0, MAX_GROUPED_EVENT_DATES)
      .map(groupedEvent => formatGroupedEventDate(groupedEvent.start))
      .filter(Boolean);
    const earliestEvent = groupedMatches[0];
    const groupedTitle = summaryDates.length > 0
      ? `${earliestEvent.title} ${summaryDates.join(', ')}${groupedMatches.length > MAX_GROUPED_EVENT_DATES ? '...' : ''}`
      : earliestEvent.title;

    filteredEvents.push({
      ...earliestEvent,
      title: groupedTitle
    });
  }

  filteredEvents.sort((a, b) => {
    const startDiff = new Date(a.start) - new Date(b.start);
    if (startDiff !== 0) {
      return startDiff;
    }

    return (a._originalOrder || 0) - (b._originalOrder || 0);
  });

  const cleanedEvents = filteredEvents.map(event => {
    const { _originalOrder, _wasModified, ...cleanEvent } = event;
    return cleanEvent;
  });
  const modifiedCount = filteredEvents.filter(event => event._wasModified).length;

  if (hiddenCount > 0 || modifiedCount > 0 || groupedCount > 0) {
    logger.info(
      logger.categories.SMART_MIRROR,
      `Event filtering: ${hiddenCount} event(s) hidden, ${modifiedCount} event(s) modified, ${groupedCount} grouped entr${groupedCount === 1 ? 'y' : 'ies'}, ${cleanedEvents.length} event(s) remaining`
    );
  }
  
  return cleanedEvents;
}

function calendarCacheKey(calendarUrls, filters) {
  return crypto.createHash('sha256').update(JSON.stringify([calendarUrls, filters])).digest('hex');
}

function expandCalendarEvent(event, now) {
  const start = event.start && new Date(event.start);
  const end = event.end && new Date(event.end);
  if (!start || isNaN(start.getTime())) return [];

  const isAllDay = event.datetype === 'date';
  const duration = end && !isNaN(end.getTime()) ? end - start : null;
  const makeEvent = (source, occurrenceStart, occurrenceEnd) => ({
    title: _extractICalStringValue(source.summary !== undefined ? source.summary : event.summary) || 'Untitled Event',
    start: occurrenceStart.toISOString(),
    end: occurrenceEnd ? occurrenceEnd.toISOString() : null,
    location: _extractICalStringValue(source.location !== undefined ? source.location : event.location) || '',
    description: _extractICalStringValue(source.description !== undefined ? source.description : event.description) || '',
    isAllDay
  });
  if (!event.rrule) return [makeEvent(event, start, end && !isNaN(end.getTime()) ? end : null)];

  const tz = !isAllDay && event.start.tz && isValidTimeZone(event.start.tz) ? event.start.tz : null;
  const toWall = date => {
    const p = tz ? partsInZone(date.getTime(), tz) : {
      year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(),
      hour: date.getHours(), minute: date.getMinutes(), second: date.getSeconds()
    };
    return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
  };
  const fromWall = date => tz
    ? new Date(wallToUtc(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), tz))
    : new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds());
  const options = event.rrule.origOptions || event.rrule.options;
  const rule = new event.rrule.constructor({
    ...options,
    tzid: null,
    dtstart: toWall(start),
    until: options.until && tz ? toWall(options.until) : options.until
  });
  const day = 86400000;
  const wallDates = rule.between(toWall(new Date(now - day)), toWall(new Date(now + (CALENDAR_WINDOW_DAYS + 1) * day)), true,
    (date, index) => index < MAX_CALENDAR_OCCURRENCES_PER_EVENT);
  const key = date => isAllDay ? toWall(date).toISOString().slice(0, 10) : date.getTime();
  const excluded = new Set(Object.values(event.exdate || {}).map(key));
  const overrides = Object.values(event.recurrences || {});
  const overridden = new Set(overrides.filter(item => item.recurrenceid).map(item => key(item.recurrenceid)));
  const result = [];
  for (const wall of wallDates) {
    const occurrence = fromWall(wall);
    if (excluded.has(key(occurrence)) || overridden.has(key(occurrence))) continue;
    let occurrenceEnd = duration === null ? null : new Date(occurrence.getTime() + duration);
    if (isAllDay && end) {
      const days = Math.round((toWall(end) - toWall(start)) / day);
      occurrenceEnd = fromWall(new Date(wall.getTime() + days * day));
    }
    result.push(makeEvent(event, occurrence, occurrenceEnd));
  }
  for (const override of overrides) {
    if (!override.start || String(override.status || '').toUpperCase() === 'CANCELLED') continue;
    const overrideStart = new Date(override.start);
    if (isNaN(overrideStart.getTime())) continue;
    const overrideEnd = override.end ? new Date(override.end) : duration === null ? null : new Date(overrideStart.getTime() + duration);
    result.push(makeEvent(override, overrideStart, overrideEnd && !isNaN(overrideEnd.getTime()) ? overrideEnd : null));
  }
  return result;
}

function renderCalendarEvents(eventsByUrl, statuses, now, filters) {
  const allEvents = [];
  const fetchStatus = Object.create(null);
  for (const [url, status] of Object.entries(statuses)) fetchStatus[url] = { ...status };
  for (const [url, feed] of Object.entries(eventsByUrl)) {
    const feedEvents = feed.sourceEvents.flatMap(event => expandCalendarEvent(event, now));
    allEvents.push(...feedEvents);
    fetchStatus[url].eventCount = feedEvents.filter(event => {
      const start = new Date(event.start).getTime();
      return start > now && start < now + CALENDAR_WINDOW_DAYS * 86400000;
    }).length;
  }
  const futureEvents = allEvents.filter(event => new Date(event.start).getTime() > now)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const upcomingEvents = futureEvents
    .filter(event => new Date(event.start).getTime() < now + CALENDAR_WINDOW_DAYS * 86400000)
    .map(event => ({ ...event, daysFromNow: Math.floor((new Date(event.start).getTime() - now) / 86400000) }));
  const events = _applyEventFilters(upcomingEvents, filters).slice(0, 10);
  return {
    events,
    fetchStatus,
    calendarSummary: {
      parsedItems: Object.values(eventsByUrl).reduce((sum, feed) => sum + feed.parsedItems, 0),
      upcoming: upcomingEvents.length,
      shown: events.length,
      windowDays: CALENDAR_WINDOW_DAYS,
      nextEventDate: futureEvents[0]?.start || null
    }
  };
}

// Fetch calendar events from ICS feed with server-side caching
async function fetchCalendarEvents(calendarUrls, forceRefresh = false) {
  logger.debug(logger.categories.SMART_MIRROR, `Fetching calendar events from ${calendarUrls?.length || 0} feeds (forceRefresh: ${forceRefresh})`);
  
  if (!calendarUrls || calendarUrls.length === 0) {
    logger.warning(logger.categories.SMART_MIRROR, 'No calendar URLs configured');
    return { success: false, error: 'No calendar URLs configured', events: [], cached: false };
  }
  
  // Load config to get cache TTL
  const config = loadConfig();
  const cacheTTL = (config.calendarCacheTTL || DEFAULT_CALENDAR_CACHE_TTL) * 1000; // Convert to milliseconds
  const now = Date.now();
  const cacheKey = calendarCacheKey(calendarUrls, config.calendarEventFilters);
  const sameCache = calendarCache.key === cacheKey;
  const previousData = sameCache ? calendarCache.data : null;
  const etags = Object.assign(Object.create(null), sameCache ? calendarCache.etags : null);
  const lastModified = Object.assign(Object.create(null), sameCache ? calendarCache.lastModified : null);
  const cacheErrors = Object.assign(Object.create(null), sameCache ? calendarCache.errors : null);
  
  // Check if we have valid cached data
  const cacheAge = now - calendarCache.timestamp;
  const isCacheValid = previousData !== null && cacheAge < cacheTTL && !forceRefresh;
  
  if (isCacheValid) {
    logger.info(logger.categories.SMART_MIRROR, `Returning cached calendar data (age: ${Math.floor(cacheAge / 1000)}s, TTL: ${cacheTTL / 1000}s)`);
    const { eventsByUrl, ...cachedData } = previousData;
    return {
      ...cachedData,
      ...renderCalendarEvents(eventsByUrl, cachedData.fetchStatus, now, config.calendarEventFilters),
      cached: true,
      cacheAge: Math.floor(cacheAge / 1000),
      lastFetch: new Date(calendarCache.timestamp).toISOString()
    };
  }
  
  // Prevent rapid re-fetches on errors (backoff period defined by constant)
  const timeSinceLastAttempt = now - calendarCache.lastFetchAttempt;
  if (timeSinceLastAttempt < CALENDAR_CACHE_BACKOFF_MS && previousData !== null && !forceRefresh) {
    logger.warning(logger.categories.SMART_MIRROR, `Using stale cache due to recent fetch attempt (${Math.floor(timeSinceLastAttempt / 1000)}s ago)`);
    const { eventsByUrl, ...cachedData } = previousData;
    return {
      ...cachedData,
      ...renderCalendarEvents(eventsByUrl, cachedData.fetchStatus, now, config.calendarEventFilters),
      cached: true,
      stale: true,
      cacheAge: Math.floor(cacheAge / 1000),
      lastFetch: new Date(calendarCache.timestamp).toISOString()
    };
  }
  
  // Update last fetch attempt timestamp
  calendarCache.lastFetchAttempt = now;
  
  logger.info(logger.categories.SMART_MIRROR, `Cache expired or invalid, fetching fresh calendar data`);
  
  const errors = [];
  const fetchStatus = Object.create(null);
  const eventsByUrl = Object.create(null);
  
  for (let url of calendarUrls) {
    if (!url || url.trim() === '') continue;
    
    // Convert webcal:// to https:// for Apple Calendar feeds
    url = url.trim().replace(/^webcals?:\/\//i, 'https://');
    
    try {
      const parsedUrl = new URL(url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('Only HTTP and HTTPS protocols are supported.');
      }
      
      // Prepare conditional request headers
      const headers = {};
      if (etags[url]) {
        headers['If-None-Match'] = etags[url];
      }
      if (lastModified[url]) {
        headers['If-Modified-Since'] = lastModified[url];
      }
      
      const response = await axios.get(url, { 
        timeout: 10000,
        headers,
        responseType: 'arraybuffer',
        maxContentLength: MAX_CALENDAR_BYTES,
        validateStatus: (status) => {
          // Accept 200 (OK), 304 (Not Modified), and treat others as errors
          return status === 200 || status === 304;
        }
      });
      
      // Handle 304 Not Modified - content hasn't changed
      if (response.status === 304) {
        const previousFeed = previousData?.eventsByUrl?.[url];
        if (!previousFeed) throw new Error('Calendar returned 304 without cached feed data.');
        eventsByUrl[url] = previousFeed;
        fetchStatus[url] = { status: 'not_modified', cached: true, parsedItems: previousFeed.parsedItems };
        continue;
      }
      
      let data = Buffer.from(response.data);
      if (data[0] === 0x1f && data[1] === 0x8b) data = gunzipSync(data, { maxOutputLength: MAX_CALENDAR_BYTES });
      const events = await ical.async.parseICS(data.toString('utf8'));

      if (response.headers.etag) etags[url] = response.headers.etag;
      else delete etags[url];
      if (response.headers['last-modified']) lastModified[url] = response.headers['last-modified'];
      else delete lastModified[url];
      
      // Process events
      const feedEvents = Object.values(events).filter(event => event.type === 'VEVENT');
      eventsByUrl[url] = { sourceEvents: feedEvents, parsedItems: Object.keys(events).length };
      fetchStatus[url] = { status: 'success', parsedItems: Object.keys(events).length };
      logger.success(logger.categories.SMART_MIRROR, `Fetched ${feedEvents.length} events from calendar`);
      
      // Clear error state for this URL on success
      if (cacheErrors[url]) {
        delete cacheErrors[url];
      }
      
    } catch (err) {
      const errorMsg = `Failed to fetch calendar from ${url}: ${err.message}`;
      logger.error(logger.categories.SMART_MIRROR, errorMsg);
      
      // Store error state
      cacheErrors[url] = {
        message: err.message,
        timestamp: now,
        statusCode: err.response?.status
      };
      
      // Handle rate limiting (429) or server errors (5xx) by using stale cache
      if (err.response?.status === 429 || (err.response?.status >= 500 && err.response?.status < 600)) {
        logger.warning(logger.categories.SMART_MIRROR, `Rate limited or server error for ${url}, using stale cache if available`);
        errors.push(`${errorMsg} (using cached data)`);
        fetchStatus[url] = { status: 'error_cached', error: err.message, statusCode: err.response?.status };
        
        // Use cached events for this URL if available
        if (previousData?.eventsByUrl?.[url]) {
          eventsByUrl[url] = previousData.eventsByUrl[url];
          fetchStatus[url].parsedItems = eventsByUrl[url].parsedItems;
        }
      } else {
        errors.push(errorMsg);
        fetchStatus[url] = { status: 'error', error: err.message };
      }
      if (!eventsByUrl[url]) {
        delete etags[url];
        delete lastModified[url];
      }
    }
  }
  
  // Update cache
  const result = {
    success: true,
    ...renderCalendarEvents(eventsByUrl, fetchStatus, now, config.calendarEventFilters),
    errors: errors.length > 0 ? errors : null,
    cached: false,
    lastFetch: new Date(now).toISOString()
  };
  
  calendarCache.data = {
    ...result,
    eventsByUrl // Store for 304 handling
  };
  calendarCache.timestamp = now;
  calendarCache.key = cacheKey;
  calendarCache.etags = etags;
  calendarCache.lastModified = lastModified;
  calendarCache.errors = cacheErrors;
  
  logger.success(logger.categories.SMART_MIRROR, `Calendar cache updated with ${result.events.length} events`);
  
  return result;
}

// Fetch news from RSS feeds
async function fetchNews(feedUrls) {
  logger.debug(logger.categories.SMART_MIRROR, `Fetching news from ${feedUrls.length} feeds`);
  
  if (!feedUrls || feedUrls.length === 0) {
    logger.warning(logger.categories.SMART_MIRROR, 'No news feed URLs configured');
    return { success: false, error: 'No news feed URLs configured', items: [] };
  }
  
  const parser = new Parser({
    timeout: 10000,
    customFields: {
      item: ['media:content', 'media:thumbnail']
    }
  });
  
  const allItems = [];
  const errors = [];
  
  for (const url of feedUrls) {
    if (!url || url.trim() === '') continue;
    
    try {
      logger.info(logger.categories.SMART_MIRROR, `Fetching RSS feed from: ${url}`);
      const feed = await parser.parseURL(url);
      
      const items = feed.items.slice(0, 5).map(item => ({
        title: item.title || 'Untitled',
        link: item.link || '',
        pubDate: item.pubDate || item.isoDate || '',
        source: feed.title || url,
        description: item.contentSnippet || item.content || '',
        image: item['media:thumbnail']?.[0]?.$ || item['media:content']?.[0]?.$ || null
      }));
      
      allItems.push(...items);
      logger.success(logger.categories.SMART_MIRROR, `Fetched ${items.length} news items from ${feed.title || url}`);
    } catch (err) {
      const errorMsg = `Failed to fetch RSS feed from ${url}: ${err.message}`;
      logger.error(logger.categories.SMART_MIRROR, errorMsg);
      errors.push(errorMsg);
    }
  }
  
  // Sort by date (newest first)
  allItems.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
  
  // Limit to 15 most recent items
  const limitedItems = allItems.slice(0, 15);
  
  return {
    success: true,
    items: limitedItems,
    errors: errors.length > 0 ? errors : null
  };
}

/**
 * Build a Google News RSS URL for a specific region/query.
 * Falls back to a plain query search if region is not granular enough.
 */
function _buildGoogleNewsUrl(region) {
  const encoded = encodeURIComponent(region);
  return `https://news.google.com/rss/search?q=${encoded}&hl=en&gl=US&ceid=US:en`;
}

/**
 * Keywords whose presence in an address strongly suggests a non-residential place
 * (landmark, business, institution, venue, etc.).
 */
const LANDMARK_KEYWORDS = [
  'park', 'stadium', 'arena', 'center', 'centre', 'hotel', 'resort', 'inn',
  'motel', 'mall', 'airport', 'museum', 'theater', 'theatre', 'university',
  'college', 'hospital', 'church', 'cathedral', 'convention', 'casino',
  'beach', 'lake', 'mountain', 'zoo', 'aquarium', 'library', 'plaza',
  'tower', 'building', 'square', 'garden', 'gardens', 'field', 'ballpark',
  'amphitheater', 'amphitheatre', 'raceway', 'racetrack', 'speedway',
  'fairgrounds', 'expo', 'pavilion', 'terminal', 'station', 'depot',
  'campground', 'campsite', 'spa', 'lodge', 'manor', 'estate',
  'winery', 'brewery', 'distillery', 'restaurant', 'bar', 'club'
];

/**
 * Pre-compiled case-insensitive whole-word patterns for each landmark keyword.
 * Built once at module load to avoid per-call RegExp construction.
 */
const LANDMARK_PATTERNS = LANDMARK_KEYWORDS.map(kw => new RegExp(`\\b${kw}\\b`, 'i'));

/**
 * Classify an address string as 'residential', 'landmark', or 'city'.
 *
 * - 'residential': Starts with a street number (e.g. "123 Main St, Dallas, TX 75201")
 * - 'landmark':    Contains a recognizable non-residential keyword (e.g. "Fenway Park, Boston, MA")
 * - 'city':        Simple city/region reference (e.g. "Paris, France", "New York, NY")
 *
 * @param {string} address
 * @returns {'residential'|'landmark'|'city'}
 */
function _classifyAddress(address) {
  if (!address || !address.trim()) return 'city';
  const trimmed = address.trim();

  // Residential: starts with a house/unit number followed by whitespace and a word
  if (/^\d+\s+\w/.test(trimmed)) {
    return 'residential';
  }

  // Landmark: contains a recognized non-residential keyword (case-insensitive patterns)
  for (const pattern of LANDMARK_PATTERNS) {
    if (pattern.test(trimmed)) {
      return 'landmark';
    }
  }

  return 'city';
}

/**
 * Parse a free-form address string into its component parts.
 * Handles common US formats such as:
 *   "123 Main St, Springfield, IL 62701"
 *   "123 Main St, Springfield IL 62701"
 *   "Springfield, IL"
 *   "Paris, France"
 *
 * @param {string} address
 * @returns {{ streetAddress?: string, city?: string, state?: string, zip?: string, country?: string }}
 */
function _extractAddressComponents(address) {
  if (!address || !address.trim()) return {};
  const parts = address.trim().split(',').map(p => p.trim()).filter(Boolean);
  const result = {};

  if (parts.length === 0) return result;

  const lastPart = parts[parts.length - 1];

  // Check whether last part looks like "IL" or "IL 62701"
  const stateZipMatch = lastPart.match(/^([A-Z]{2})\s*(\d{5}(?:-\d{4})?)?$/);
  if (stateZipMatch) {
    result.state = stateZipMatch[1];
    if (stateZipMatch[2]) result.zip = stateZipMatch[2];
    if (parts.length >= 2) result.city = parts[parts.length - 2];
    if (parts.length >= 3) result.streetAddress = parts.slice(0, parts.length - 2).join(', ');
  } else {
    // Last part may be "City ST 62701", a country name, or something else
    const cityStateZipMatch = lastPart.match(/^(.*?)\s+([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
    if (cityStateZipMatch) {
      result.city = cityStateZipMatch[1];
      result.state = cityStateZipMatch[2];
      result.zip = cityStateZipMatch[3];
      if (parts.length >= 2) result.streetAddress = parts.slice(0, parts.length - 1).join(', ');
    } else {
      // Treat as city + country/region (e.g. "Paris, France")
      result.city = parts[0];
      if (parts.length >= 2) result.country = parts[parts.length - 1];
      if (parts.length >= 3) result.streetAddress = parts.slice(1, parts.length - 1).join(', ');
    }
  }

  return result;
}

/**
 * Extract the two-letter US state abbreviation from any address string.
 * Returns null if no state can be identified.
 *
 * @param {string} address
 * @returns {string|null}
 */
function _extractState(address) {
  if (!address) return null;
  const components = _extractAddressComponents(address);
  return components.state || null;
}

/**
 * Build an optimized Google News search query from an address/location string.
 *
 * Rules:
 *  - Residential addresses → expand to "City, ST [ZIP]" (street number stripped)
 *  - Landmark/business/venue addresses → use name + city for precise matching
 *  - Simple city/region strings → used as-is, with state disambiguation added
 *    when the destination state differs from the admin's home state
 *
 * @param {string} address     - Destination or event address
 * @param {string} homeAddress - Admin's home address (for state-comparison context)
 * @returns {string}           - Search query string
 */
function _buildRegionNewsQuery(address, homeAddress) {
  if (!address || !address.trim()) return address || '';
  const trimmed = address.trim();
  const type = _classifyAddress(trimmed);
  const parts = trimmed.split(',').map(p => p.trim()).filter(Boolean);

  if (type === 'residential') {
    // Strip the street-level portion; keep city + state (+ ZIP if present)
    if (parts.length >= 2) {
      const locationParts = parts.slice(1);
      const query = locationParts.join(', ');
      logger.debug(
        logger.categories.SMART_MIRROR,
        `Regional news: residential address expanded from "${trimmed}" to "${query}"`
      );
      return query;
    }
    // Fallback: return as-is if we cannot parse further
    return trimmed;
  }

  if (type === 'landmark') {
    // Use the landmark name with city context to avoid ambiguity
    const landmarkName = parts[0];
    if (parts.length >= 2) {
      // Include up to two additional parts (city + state) for disambiguation
      const cityContext = parts.slice(1, 3).join(', ');
      const query = `"${landmarkName}" ${cityContext}`;
      logger.debug(
        logger.categories.SMART_MIRROR,
        `Regional news: landmark address "${trimmed}" → query "${query}"`
      );
      return query;
    }
    return landmarkName;
  }

  // City/region type — check whether state disambiguation is needed
  // (e.g. "Paris, TX" must not be confused with "Paris, France")
  if (homeAddress) {
    const homeState = _extractState(homeAddress);
    const destComponents = _extractAddressComponents(trimmed);
    const destState = destComponents.state;

    if (homeState && destState && homeState !== destState) {
      // Destination is in a different US state — keep full "City, ST" string so the
      // search engine can differentiate (e.g. "Paris, TX" vs. user's home in "IL")
      logger.debug(
        logger.categories.SMART_MIRROR,
        `Regional news: cross-state destination "${trimmed}" (home: ${homeState}, dest: ${destState}) kept verbatim for disambiguation`
      );
    }
  }

  return trimmed;
}

/**
 * Fetch region-specific news headlines using Google News RSS.
 *
 * The third parameter `homeAddress` is optional and defaults to an empty string
 * (backward compatible with all existing callers that only pass `region` or
 * `region, count`).
 *
 * @param {string} region      - Location/region name (e.g., "Paris, France")
 * @param {number} count       - Maximum number of headlines to return
 * @param {string} [homeAddress=''] - Admin's home address for query disambiguation (optional)
 * @returns {Promise<{region: string, searchQuery: string, items: Array, error?: string}>}
 */
async function fetchRegionNews(region, count = 2, homeAddress = '') {
  if (!region || region.trim() === '') {
    return { region, searchQuery: '', items: [], error: 'No region specified' };
  }
  const trimmedRegion = region.trim();
  const searchQuery = _buildRegionNewsQuery(trimmedRegion, homeAddress);
  const url = _buildGoogleNewsUrl(searchQuery);
  const parser = new Parser({
    timeout: 10000,
    customFields: { item: ['media:content', 'media:thumbnail'] }
  });
  try {
    logger.info(logger.categories.SMART_MIRROR, `Fetching region news for "${trimmedRegion}" (query: "${searchQuery}") from Google News RSS`);
    const feed = await parser.parseURL(url);
    const items = feed.items.slice(0, count).map(item => ({
      title: item.title || 'Untitled',
      link: item.link || '',
      pubDate: item.pubDate || item.isoDate || '',
      source: item.creator || feed.title || 'Google News',
      description: item.contentSnippet || item.content || '',
      image: item['media:thumbnail']?.[0]?.$ || item['media:content']?.[0]?.$ || null
    }));
    logger.success(logger.categories.SMART_MIRROR, `Fetched ${items.length} region news items for "${trimmedRegion}"`);
    return { region: trimmedRegion, searchQuery, items };
  } catch (err) {
    logger.warning(logger.categories.SMART_MIRROR, `Failed to fetch region news for "${trimmedRegion}": ${err.message}`);
    return { region: trimmedRegion, searchQuery, items: [], error: err.message };
  }
}

/**
 * Fetch region-based news for upcoming vacation destinations.
 * Uses vacation dates that start within the configured days-in-advance window.
 * @param {Array}  vacationDates - Array of vacation date objects from house data
 * @param {object} newsConfig    - News widget configuration
 * @returns {Promise<{success: boolean, regions: Array}>}
 */
/**
 * Return an array of destination name strings from a vacation date object.
 * Supports both the new `destinations[]` array format and the legacy `destination` string.
 */
function _getVacationDestinationNames(vacation) {
  if (vacation.destinations && vacation.destinations.length > 0) {
    return vacation.destinations.map(d => d.name).filter(Boolean);
  }
  return vacation.destination ? [vacation.destination] : [];
}

async function fetchVacationRegionNews(vacationDates, newsConfig) {
  const daysInAdvance = newsConfig.vacationNewsDaysInAdvance ?? 7;
  const headlinesCount = newsConfig.vacationNewsHeadlinesCount ?? 2;
  const now = new Date();
  const cutoff = new Date(now.getTime() + daysInAdvance * 24 * 60 * 60 * 1000);

  // Load the admin home address for location-aware query building
  const config = loadConfig();
  const homeAddress = config.widgets?.smartWidget?.homeAddress || '';

  // Collect all distinct destination names within the window
  const destinations = new Set();
  for (const vacation of (vacationDates || [])) {
    const startDate = new Date(vacation.startDate);
    if (startDate >= now && startDate <= cutoff) {
      for (const d of _getVacationDestinationNames(vacation)) destinations.add(d);
    }
  }

  if (destinations.size === 0) {
    return { success: true, regions: [] };
  }

  const regions = [];
  for (const destination of destinations) {
    const result = await fetchRegionNews(destination, headlinesCount, homeAddress);
    regions.push(result);
  }

  return { success: true, regions };
}

/**
 * Fetch region-based news for upcoming calendar events that have a location.
 * Uses events that start within the configured days-in-advance window.
 * @param {Array}  calendarUrls - Array of ICS calendar URLs
 * @param {object} newsConfig   - News widget configuration
 * @returns {Promise<{success: boolean, regions: Array}>}
 */
async function fetchCalendarRegionNews(calendarUrls, newsConfig) {
  const daysInAdvance = newsConfig.calendarNewsDaysInAdvance ?? 2;
  const headlinesCount = newsConfig.calendarNewsHeadlinesCount ?? 2;
  const now = new Date();
  const cutoff = new Date(now.getTime() + daysInAdvance * 24 * 60 * 60 * 1000);

  // Load the admin home address for location-aware query building
  const config = loadConfig();
  const homeAddress = config.widgets?.smartWidget?.homeAddress || '';

  // Fetch calendar events
  const calendarResult = await fetchCalendarEvents(calendarUrls || []);
  const events = calendarResult.events || [];

  // Collect distinct locations for events in the window
  const locations = new Set();
  for (const event of events) {
    if (!event.location || !event.location.trim()) continue;
    const start = new Date(event.start);
    if (start >= now && start <= cutoff) {
      locations.add(event.location.trim());
    }
  }

  if (locations.size === 0) {
    return { success: true, regions: [] };
  }

  const regions = [];
  for (const location of locations) {
    const result = await fetchRegionNews(location, headlinesCount, homeAddress);
    regions.push(result);
  }

  return { success: true, regions };
}

// Get calendar cache status (for admin UI)
function getCalendarCacheStatus() {
  const config = loadConfig();
  const cacheTTL = (config.calendarCacheTTL || DEFAULT_CALENDAR_CACHE_TTL) * 1000;
  const now = Date.now();
  const hasData = calendarCache.data !== null &&
    calendarCache.key === calendarCacheKey(config.widgets?.calendar?.calendarUrls || [], config.calendarEventFilters);
  const cacheAge = hasData ? now - calendarCache.timestamp : null;
  const isValid = hasData && cacheAge < cacheTTL;
  
  return {
    enabled: true,
    lastFetch: hasData ? new Date(calendarCache.timestamp).toISOString() : null,
    cacheAge: cacheAge !== null ? Math.floor(cacheAge / 1000) : null,
    cacheTTL: cacheTTL / 1000,
    isValid,
    hasData,
    eventCount: hasData ? calendarCache.data.events.length : 0,
    errors: hasData ? calendarCache.errors : {},
    etags: hasData ? Object.keys(calendarCache.etags).length : 0,
    lastModified: hasData ? Object.keys(calendarCache.lastModified).length : 0
  };
}

// Refresh calendar cache (for manual refresh button)
async function refreshCalendarCache() {
  logger.info(logger.categories.SMART_MIRROR, 'Manual calendar cache refresh requested');
  const config = loadConfig();
  const calendarConfig = config.widgets?.calendar;
  
  if (!calendarConfig || !calendarConfig.enabled) {
    return { success: false, error: 'Calendar widget not enabled' };
  }
  
  const calendarUrls = calendarConfig.calendarUrls || [];
  if (calendarUrls.length === 0) {
    return { success: false, error: 'No calendar URLs configured' };
  }
  
  // Force refresh by passing forceRefresh=true
  return await fetchCalendarEvents(calendarUrls, true);
}

// Fetch current weather from OpenWeatherMap
async function fetchWeather(apiKey, location, units = 'imperial') {
  logger.debug(logger.categories.SMART_MIRROR, `Fetching current weather (units: ${units})`);
  
  if (!apiKey || !location) {
    const errorMsg = 'API key and location are required for weather';
    logger.warning(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
  
  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)}&appid=${apiKey}&units=${units}`;
    logger.info(logger.categories.SMART_MIRROR, `Fetching weather from OpenWeatherMap API for location: ${location}`);
    
    const response = await axios.get(url, { timeout: 10000 });
    const data = response.data;
    
    const weatherData = {
      temp: Math.round(data.main.temp),
      tempMin: Math.round(data.main.temp_min),
      tempMax: Math.round(data.main.temp_max),
      feelsLike: Math.round(data.main.feels_like),
      condition: data.weather[0]?.main || 'Unknown',
      description: data.weather[0]?.description || '',
      icon: data.weather[0]?.icon || '',
      humidity: data.main.humidity,
      pressure: data.main.pressure,
      windSpeed: Math.round(data.wind.speed),
      windDeg: data.wind.deg,
      clouds: data.clouds.all,
      sunrise: data.sys.sunrise ? new Date(data.sys.sunrise * 1000).toISOString() : null,
      sunset: data.sys.sunset ? new Date(data.sys.sunset * 1000).toISOString() : null,
      location: data.name,
      country: data.sys.country,
      units
    };
    
    logger.success(logger.categories.SMART_MIRROR, `Weather data fetched successfully for ${data.name}`);
    return { success: true, data: weatherData };
  } catch (err) {
    const errorMsg = `Failed to fetch weather: ${err.response?.data?.message || err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}

// Calendar date ('YYYY-MM-DD') at a location that is offsetSec seconds from UTC
function getLocalDateKey(timestampMs, offsetSec = 0) {
  return new Date(timestampMs + offsetSec * 1000).toISOString().split('T')[0];
}

// Whole calendar days from the location's local today to a forecast date key
function getDaysFromToday(dateKey, offsetSec = 0) {
  const todayKey = getLocalDateKey(Date.now(), offsetSec);
  return Math.round((Date.parse(dateKey) - Date.parse(todayKey)) / (1000 * 60 * 60 * 24));
}

// Find day-to-day high temperature changes of at least `threshold` in date-sorted days
function findTempChanges(days, threshold) {
  const changeDays = [];
  for (let i = 1; i < days.length; i++) {
    const prevDay = days[i - 1];
    const currDay = days[i];
    const change = currDay.tempHigh - prevDay.tempHigh;
    if (Math.abs(change) >= threshold) {
      changeDays.push({
        daysFromNow: currDay.daysFromNow,
        date: currDay.date,
        dayName: currDay.dayName || 'Unknown',
        tempHigh: currDay.tempHigh,
        prevTempHigh: prevDay.tempHigh,
        change: Math.round(change),
        direction: change > 0 ? 'up' : 'down',
        threshold
      });
    }
  }
  return changeDays;
}

// Fetch weather forecast from OpenWeatherMap
async function fetchForecast(apiKey, location, days = 5, units = 'imperial') {
  logger.debug(logger.categories.SMART_MIRROR, `Fetching ${days}-day forecast (units: ${units})`);
  
  if (!apiKey || !location) {
    const errorMsg = 'API key and location are required for forecast';
    logger.warning(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
  
  // OpenWeatherMap free tier provides ~5–6 calendar days of 3-hour interval data.
  // We allow any positive days value and let the API naturally limit the window.
  if (days < 1) {
    days = 5;
  }

  try {
    // Use 5-day/3-hour forecast endpoint (free tier); returns up to ~5–6 calendar days
    const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(location)}&appid=${apiKey}&units=${units}`;
    logger.info(logger.categories.SMART_MIRROR, `Fetching forecast from OpenWeatherMap API for location: ${location}`);
    
    const response = await axios.get(url, { timeout: 10000 });
    const data = response.data;
    
    // Offset of the forecast location from UTC, in seconds
    let offsetSec = data.city.timezone;
    if (typeof offsetSec !== 'number') {
      logger.warning(logger.categories.SMART_MIRROR, 'Forecast response has no timezone offset; grouping days by UTC');
      offsetSec = 0;
    }
    
    // Group forecast by the location's local day and get daily summary
    const dailyForecasts = {};
    
    data.list.forEach(item => {
      const dateKey = getLocalDateKey(item.dt * 1000, offsetSec);
      
      if (!dailyForecasts[dateKey]) {
        dailyForecasts[dateKey] = {
          date: dateKey,
          temps: [],
          conditions: [],
          humidity: [],
          windSpeed: [],
          pop: [], // probability of precipitation
          icons: []
        };
      }
      
      dailyForecasts[dateKey].temps.push(item.main.temp);
      dailyForecasts[dateKey].conditions.push(item.weather[0]?.main);
      dailyForecasts[dateKey].humidity.push(item.main.humidity);
      dailyForecasts[dateKey].windSpeed.push(item.wind.speed);
      dailyForecasts[dateKey].pop.push(item.pop || 0);
      dailyForecasts[dateKey].icons.push(item.weather[0]?.icon);
    });
    
    // Process daily summaries
    const forecastDays = Object.keys(dailyForecasts)
      .sort()
      .slice(0, days)
      .map(dateKey => {
        const day = dailyForecasts[dateKey];
        const tempMax = Math.round(Math.max(...day.temps));
        const tempMin = Math.round(Math.min(...day.temps));
        const avgHumidity = Math.round(day.humidity.reduce((a, b) => a + b, 0) / day.humidity.length);
        const avgWindSpeed = Math.round(day.windSpeed.reduce((a, b) => a + b, 0) / day.windSpeed.length);
        const maxPop = Math.round(Math.max(...day.pop) * 100);
        
        // Get most common condition and icon
        const conditionCounts = {};
        day.conditions.forEach(c => conditionCounts[c] = (conditionCounts[c] || 0) + 1);
        const condition = Object.keys(conditionCounts).reduce((a, b) => 
          conditionCounts[a] > conditionCounts[b] ? a : b
        );
        
        // Get icon from most common condition time
        const icon = day.icons[Math.floor(day.icons.length / 2)] || day.icons[0];
        
        return {
          date: dateKey,
          dayName: new Date(dateKey).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
          tempHigh: tempMax,
          tempLow: tempMin,
          condition,
          icon,
          humidity: avgHumidity,
          windSpeed: avgWindSpeed,
          precipChance: maxPop
        };
      });
    
    logger.success(logger.categories.SMART_MIRROR, `Forecast data fetched successfully for ${data.city.name}`);
    return {
      success: true,
      location: data.city.name,
      country: data.city.country,
      days: forecastDays,
      units,
      timezone: offsetSec
    };
  } catch (err) {
    const errorMsg = `Failed to fetch forecast: ${err.response?.data?.message || err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}

// Fetch weather forecast for a specific date with hourly details
async function fetchWeatherForDate(apiKey, location, targetDate, units = 'imperial') {
  logger.debug(logger.categories.SMART_MIRROR, `Fetching weather for date ${targetDate} (units: ${units})`);
  
  if (!apiKey || !location) {
    const errorMsg = 'API key and location are required for weather';
    logger.warning(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
  
  if (!targetDate) {
    const errorMsg = 'Target date is required';
    logger.warning(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
  
  try {
    // Use 5-day forecast endpoint (free tier) - provides 3-hour interval data
    const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(location)}&appid=${apiKey}&units=${units}`;
    logger.info(logger.categories.SMART_MIRROR, `Fetching forecast for date ${targetDate} from OpenWeatherMap API`);
    
    const response = await axios.get(url, { timeout: 10000 });
    const data = response.data;
    
    // Normalize target date to YYYY-MM-DD format
    const targetDateStr = typeof targetDate === 'string' ? targetDate : new Date(targetDate).toISOString().split('T')[0];
    
    // Filter forecast items for the target date
    const hourlyItems = data.list.filter(item => {
      const itemDate = new Date(item.dt * 1000).toISOString().split('T')[0];
      return itemDate === targetDateStr;
    });
    
    if (hourlyItems.length === 0) {
      // Date is outside forecast range (>5 days)
      logger.warning(logger.categories.SMART_MIRROR, `No forecast data available for ${targetDateStr}`);
      return { success: false, error: 'Date outside forecast range (max 5 days)' };
    }
    
    // Extract hourly forecast data
    const hourlyForecast = hourlyItems.map(item => {
      const itemDate = new Date(item.dt * 1000);
      return {
        time: itemDate.toISOString(),
        hour: itemDate.getHours(),
        temp: Math.round(item.main.temp),
        feelsLike: Math.round(item.main.feels_like),
        condition: item.weather[0]?.main || 'Unknown',
        description: item.weather[0]?.description || '',
        icon: item.weather[0]?.icon || '',
        humidity: item.main.humidity,
        windSpeed: Math.round(item.wind.speed),
        precipChance: Math.round((item.pop || 0) * 100)
      };
    });
    
    // Calculate daily summary from hourly data
    const temps = hourlyItems.map(item => item.main.temp);
    const pops = hourlyItems.map(item => item.pop || 0);
    const conditions = hourlyItems.map(item => item.weather[0]?.main);
    
    const conditionCounts = {};
    conditions.forEach(c => conditionCounts[c] = (conditionCounts[c] || 0) + 1);
    const mostCommonCondition = Object.keys(conditionCounts).reduce((a, b) => 
      conditionCounts[a] > conditionCounts[b] ? a : b
    );
    
    const summary = {
      date: targetDateStr,
      tempHigh: Math.round(Math.max(...temps)),
      tempLow: Math.round(Math.min(...temps)),
      condition: mostCommonCondition,
      icon: hourlyItems[Math.floor(hourlyItems.length / 2)]?.weather[0]?.icon || hourlyItems[0]?.weather[0]?.icon || '',
      precipChance: Math.round(Math.max(...pops) * 100)
    };
    
    logger.success(logger.categories.SMART_MIRROR, `Weather data for ${targetDateStr} fetched successfully`);
    return {
      success: true,
      location: data.city.name,
      country: data.city.country,
      date: targetDateStr,
      summary,
      hourly: hourlyForecast,
      units
    };
  } catch (err) {
    const errorMsg = `Failed to fetch weather for date: ${err.response?.data?.message || err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}

// Fetch air quality data from OpenWeatherMap Air Pollution API
async function fetchAirQuality(apiKey, location, units = 'imperial') {
  logger.debug(logger.categories.SMART_MIRROR, 'Fetching air quality data');
  
  if (!apiKey || !location) {
    const errorMsg = 'API key and location are required for air quality';
    logger.warning(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
  
  try {
    // First, get coordinates for the location
    const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(location)}&limit=1&appid=${apiKey}`;
    const geoResponse = await axios.get(geoUrl, { timeout: 10000 });
    
    if (!geoResponse.data || geoResponse.data.length === 0) {
      throw new Error('Location not found');
    }
    
    const { lat, lon, name, country } = geoResponse.data[0];
    
    // Fetch current air quality
    const currentAqUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`;
    const currentResponse = await axios.get(currentAqUrl, { timeout: 10000 });
    const currentData = currentResponse.data.list[0];
    
    // Fetch air quality forecast (5 days)
    const forecastAqUrl = `https://api.openweathermap.org/data/2.5/air_pollution/forecast?lat=${lat}&lon=${lon}&appid=${apiKey}`;
    const forecastResponse = await axios.get(forecastAqUrl, { timeout: 10000 });
    const forecastData = forecastResponse.data.list;
    
    // Get current weather for temperature check
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=${units}`;
    const weatherResponse = await axios.get(weatherUrl, { timeout: 10000 });
    const currentTemp = Math.round(weatherResponse.data.main.temp);
    
    // Process current AQI
    const currentAqi = currentData.main.aqi;
    const currentComponents = currentData.components;
    
    // Get today and tomorrow's forecast (average of readings)
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfterTomorrow = new Date(tomorrow);
    dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 1);
    
    // Filter forecast data for today and tomorrow
    const todayData = forecastData.filter(item => {
      const itemDate = new Date(item.dt * 1000);
      return itemDate >= today && itemDate < tomorrow;
    });
    
    const tomorrowData = forecastData.filter(item => {
      const itemDate = new Date(item.dt * 1000);
      return itemDate >= tomorrow && itemDate < dayAfterTomorrow;
    });
    
    // Calculate average AQI for today and tomorrow
    const todayAqi = todayData.length > 0 
      ? Math.round(todayData.reduce((sum, item) => sum + item.main.aqi, 0) / todayData.length)
      : currentAqi;
    
    const tomorrowAqi = tomorrowData.length > 0
      ? Math.round(tomorrowData.reduce((sum, item) => sum + item.main.aqi, 0) / tomorrowData.length)
      : null;
    
    // AQI classification (1-5 scale from OpenWeatherMap)
    const getAqiLabel = (aqi) => {
      const labels = {
        1: 'Good',
        2: 'Fair',
        3: 'Moderate',
        4: 'Poor',
        5: 'Very Poor'
      };
      return labels[aqi] || 'Unknown';
    };
    
    const airQualityData = {
      location: name,
      country: country,
      coordinates: { lat, lon },
      current: {
        aqi: currentAqi,
        label: getAqiLabel(currentAqi),
        components: {
          co: currentComponents.co,
          no: currentComponents.no,
          no2: currentComponents.no2,
          o3: currentComponents.o3,
          so2: currentComponents.so2,
          pm2_5: currentComponents.pm2_5,
          pm10: currentComponents.pm10,
          nh3: currentComponents.nh3
        }
      },
      today: {
        aqi: todayAqi,
        label: getAqiLabel(todayAqi)
      },
      tomorrow: tomorrowAqi ? {
        aqi: tomorrowAqi,
        label: getAqiLabel(tomorrowAqi)
      } : null,
      currentTemp: currentTemp,
      units: units,
      // Determine if conditions are favorable (good AQI and temp <= 75°F or 24°C)
      isFavorable: currentAqi === 1 && (
        (units === 'imperial' && currentTemp <= 75) ||
        (units === 'metric' && currentTemp <= 24)
      )
    };
    
    logger.success(logger.categories.SMART_MIRROR, `Air quality data fetched successfully for ${name}`);
    return { success: true, data: airQualityData };
  } catch (err) {
    const errorMsg = `Failed to fetch air quality: ${err.response?.data?.message || err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}

// Fetch Home Assistant media player state
async function fetchHomeAssistantMedia(haUrl, haToken, entityIds) {
  if (!haUrl || !haToken || !entityIds || entityIds.length === 0) {
    return { success: false, error: 'Home Assistant URL, token, and entity IDs are required' };
  }

  try {
    // Remove trailing slash from URL if present
    const baseUrl = haUrl.replace(/\/$/, '');
    
    // Fetch state for all specified entities
    const statePromises = entityIds.map(async entityId => {
      try {
        const response = await axios.get(
          `${baseUrl}/api/states/${entityId}`,
          {
            ...HOME_ASSISTANT_AXIOS_CONFIG,
            headers: {
              ...HOME_ASSISTANT_AXIOS_CONFIG.headers,
              'Authorization': `Bearer ${haToken}`,
              'Content-Type': 'application/json'
            },
            timeout: 5000
          }
        );
        return { entityId, data: response.data, error: null };
      } catch (err) {
        // Log detailed error information for debugging
        if (err.response) {
          // Server responded with error status
          if (err.response.status === 401) {
            logger.error(logger.categories.SMART_MIRROR, `Home Assistant authentication failed for ${entityId}: Invalid or expired token`);
          } else if (err.response.status === 404) {
            logger.warning(logger.categories.SMART_MIRROR, `Entity ${entityId} not found in Home Assistant`);
          } else {
            logger.warning(logger.categories.SMART_MIRROR, `Failed to fetch entity ${entityId}: HTTP ${err.response.status}`);
          }
        } else if (err.request) {
          // Request made but no response received
          logger.warning(logger.categories.SMART_MIRROR, `No response from Home Assistant for ${entityId}: ${err.message}`);
        } else {
          // Error setting up the request
          logger.warning(logger.categories.SMART_MIRROR, `Failed to fetch entity ${entityId}: ${err.message}`);
        }
        return { entityId, data: null, error: err.message };
      }
    });

    const results = await Promise.all(statePromises);
    
    // Find first playing or paused media player, or first idle/standby
    let activePlayer = results.find(r => r.data && (r.data.state === 'playing' || r.data.state === 'paused'));
    if (!activePlayer) {
      activePlayer = results.find(r => r.data && r.data.state);
    }

    if (!activePlayer || !activePlayer.data) {
      return { 
        success: true, 
        state: 'idle',
        message: 'No active media players found'
      };
    }

    const playerData = activePlayer.data;
    const attributes = playerData.attributes || {};

    // Extract platform/app name from entity_picture or app_name
    let platform = attributes.app_name || attributes.source || '';
    if (!platform && attributes.entity_picture) {
      // Try to extract platform from entity picture URL
      const picMatch = attributes.entity_picture.match(/\/(spotify|plex|chromecast|sonos|youtube|netflix)/i);
      if (picMatch) {
        platform = picMatch[1].charAt(0).toUpperCase() + picMatch[1].slice(1);
      }
    }

    logger.success(logger.categories.SMART_MIRROR, `Media player data fetched for ${activePlayer.entityId}`);

    return {
      success: true,
      entityId: activePlayer.entityId,
      entityName: attributes.friendly_name || activePlayer.entityId,
      state: playerData.state,
      title: attributes.media_title || '',
      artist: attributes.media_artist || '',
      album: attributes.media_album_name || '',
      artworkUrl: attributes.entity_picture ? `${baseUrl}${attributes.entity_picture}` : null,
      platform: platform || 'Media Player',
      duration: attributes.media_duration || 0,
      position: attributes.media_position || 0,
      volume: attributes.volume_level ? Math.round(attributes.volume_level * 100) : null
    };
  } catch (err) {
    const errorMsg = `Failed to fetch Home Assistant media: ${err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}


/**
 * Fetch the current state of all configured media player entities for admin validation.
 * Unlike fetchHomeAssistantMedia (which returns only the first active player), this
 * function returns the state of every entity in the list so admins can inspect
 * each one individually.
 *
 * @param {string} haUrl - Home Assistant base URL (e.g. http://homeassistant.local:8123)
 * @param {string} haToken - Long-lived access token
 * @param {string[]} entityIds - Array of media_player entity IDs to query
 * @returns {Promise<{success: boolean, entities?: Array, error?: string}>}
 */
async function fetchAllMediaPlayerStates(haUrl, haToken, entityIds) {
  if (!haUrl || !haToken || !entityIds || entityIds.length === 0) {
    return { success: false, error: 'Home Assistant URL, token, and entity IDs are required' };
  }

  const baseUrl = haUrl.replace(/\/$/, '');

  try {
    const statePromises = entityIds.map(async entityId => {
      try {
        const response = await axios.get(
          `${baseUrl}/api/states/${entityId}`,
          {
            ...HOME_ASSISTANT_AXIOS_CONFIG,
            headers: {
              ...HOME_ASSISTANT_AXIOS_CONFIG.headers,
              'Authorization': `Bearer ${haToken}`,
              'Content-Type': 'application/json'
            },
            timeout: 5000
          }
        );
        const data = response.data;
        const attrs = data.attributes || {};
        return {
          entityId,
          found: true,
          state: data.state,
          friendlyName: attrs.friendly_name || entityId,
          title: attrs.media_title || '',
          artist: attrs.media_artist || ''
        };
      } catch (err) {
        return {
          entityId,
          found: false,
          error: err.response?.status === 404 ? 'Entity not found in Home Assistant' : err.message
        };
      }
    });

    const entities = await Promise.all(statePromises);
    return { success: true, entities };
  } catch (err) {
    const errorMsg = `Failed to fetch media player states: ${err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}

// Test weather API connection
async function testWeatherConnection(apiKey, location, units = 'imperial') {
  logger.info(logger.categories.SMART_MIRROR, `Testing weather API connection for location: ${location}`);
  
  if (!apiKey || !location) {
    return {
      success: false,
      error: 'API key and location are required',
      message: 'Please provide both an API key and location to test the connection.'
    };
  }
  
  if (!apiKey.trim()) {
    return {
      success: false,
      error: 'Invalid API Key',
      message: 'API key cannot be empty.'
    };
  }
  
  if (!location.trim()) {
    return {
      success: false,
      error: 'Invalid Location',
      message: 'Location cannot be empty.'
    };
  }
  
  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)}&appid=${apiKey}&units=${units}`;
    const response = await axios.get(url, { timeout: 10000 });
    
    if (response.status === 200 && response.data) {
      logger.success(logger.categories.SMART_MIRROR, `Weather API test successful for ${location}`);
      return {
        success: true,
        message: `Successfully connected to OpenWeatherMap API. Found weather data for "${response.data.name}".`,
        data: {
          location: response.data.name,
          temp: Math.round(response.data.main.temp),
          condition: response.data.weather[0]?.main || 'Unknown',
          country: response.data.sys?.country || '',
          timezoneOffset: response.data.timezone,
          lat: response.data.coord?.lat,
          lon: response.data.coord?.lon
        }
      };
    }
    
    return {
      success: false,
      error: 'Unexpected Response',
      message: 'Received an unexpected response from the weather API.'
    };
  } catch (err) {
    logger.error(logger.categories.SMART_MIRROR, `Weather API test failed: ${err.message}`);
    
    if (err.response) {
      if (err.response.status === 401) {
        return {
          success: false,
          error: 'Invalid API Key',
          message: 'The API key is invalid. Please check your OpenWeatherMap API key and try again.'
        };
      } else if (err.response.status === 404) {
        return {
          success: false,
          error: 'Location Not Found',
          message: `Could not find weather data for "${location}". Please check the location name and try again.`
        };
      } else if (err.response.status >= 500) {
        return {
          success: false,
          error: 'Server Error',
          message: 'OpenWeatherMap API is currently unavailable. Please try again later.'
        };
      }
      return {
        success: false,
        error: `HTTP ${err.response.status}`,
        message: `Received error ${err.response.status} from OpenWeatherMap API.`
      };
    }
    
    if (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED') {
      return {
        success: false,
        error: 'Cannot Reach Server',
        message: 'Could not connect to OpenWeatherMap API. Please check your internet connection.'
      };
    }
    
    if (err.code === 'ETIMEDOUT' || err.code === 'ECONNABORTED') {
      return {
        success: false,
        error: 'Connection Timeout',
        message: 'Connection to OpenWeatherMap API timed out. Please try again.'
      };
    }
    
    return {
      success: false,
      error: 'Connection Failed',
      message: `Failed to connect to weather API: ${err.message}`
    };
  }
}

// Test calendar feed connection
async function testCalendarFeed(feedUrls) {
  logger.info(logger.categories.SMART_MIRROR, `Testing calendar feed connection for ${feedUrls.length} feeds`);
  
  if (!feedUrls || feedUrls.length === 0) {
    return {
      success: false,
      error: 'No URLs Provided',
      message: 'Please provide at least one calendar feed URL.'
    };
  }
  
  const results = [];
  let successCount = 0;
  let errorCount = 0;
  const calendarResult = await fetchCalendarEvents(feedUrls);
  
  for (const url of feedUrls) {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) continue;
    
    // Convert webcal:// to https:// securely
    let finalUrl = trimmedUrl;
    if (trimmedUrl.toLowerCase().startsWith('webcal://')) {
      finalUrl = 'https://' + trimmedUrl.substring(9);
    } else if (trimmedUrl.toLowerCase().startsWith('webcals://')) {
      finalUrl = 'https://' + trimmedUrl.substring(10);
    }
    
    // Validate URL format
    try {
      const parsedUrl = new URL(finalUrl);
      // Only allow http and https protocols
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        results.push({
          url: trimmedUrl,
          success: false,
          error: 'Invalid Protocol',
          message: 'Only HTTP and HTTPS protocols are supported.'
        });
        errorCount++;
        continue;
      }
    } catch (err) {
      results.push({
        url: trimmedUrl,
        success: false,
        error: 'Malformed URL',
        message: 'The URL format is invalid.'
      });
      errorCount++;
      continue;
    }
    
    const status = calendarResult.fetchStatus?.[finalUrl];
    if (status && (status.status === 'success' || status.status === 'not_modified')) {
      results.push({
        url: trimmedUrl,
        success: true,
        message: `Parsed ${status.parsedItems} items; ${status.eventCount} upcoming in the display window.`,
        eventCount: status.eventCount
      });
      successCount++;
    } else {
      results.push({
        url: trimmedUrl,
        success: false,
        error: 'Connection Failed',
        message: status?.status === 'error_cached'
          ? 'Feed unavailable; cached events are being shown.'
          : 'Failed to fetch calendar feed.'
      });
      errorCount++;
    }
  }
  
  const overallSuccess = successCount > 0 && errorCount === 0;
  const message = errorCount === 0
    ? `Successfully tested ${successCount} calendar feed(s).`
    : `Tested ${successCount + errorCount} feed(s): ${successCount} successful, ${errorCount} failed.`;
  
  return {
    success: overallSuccess,
    message,
    results,
    calendarSummary: calendarResult.calendarSummary,
    summary: {
      total: successCount + errorCount,
      successful: successCount,
      failed: errorCount
    }
  };
}

// Test news feed connection
async function testNewsFeed(feedUrls) {
  logger.info(logger.categories.SMART_MIRROR, `Testing news feed connection for ${feedUrls.length} feeds`);
  
  if (!feedUrls || feedUrls.length === 0) {
    return {
      success: false,
      error: 'No URLs Provided',
      message: 'Please provide at least one news feed URL.'
    };
  }
  
  const parser = new Parser({
    timeout: 10000,
    customFields: {
      item: ['media:content', 'media:thumbnail']
    }
  });
  
  const results = [];
  let successCount = 0;
  let errorCount = 0;
  
  for (const url of feedUrls) {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) continue;
    
    // Validate URL format
    try {
      new URL(trimmedUrl);
    } catch (err) {
      results.push({
        url: trimmedUrl,
        success: false,
        error: 'Malformed URL',
        message: 'The URL format is invalid.'
      });
      errorCount++;
      continue;
    }
    
    try {
      logger.info(logger.categories.SMART_MIRROR, `Testing news feed: ${trimmedUrl}`);
      const feed = await parser.parseURL(trimmedUrl);
      
      const itemCount = feed.items?.length || 0;
      logger.success(logger.categories.SMART_MIRROR, `News feed test successful: ${trimmedUrl} (${itemCount} items)`);
      
      results.push({
        url: trimmedUrl,
        success: true,
        message: `Successfully fetched RSS feed "${feed.title || 'Unknown'}" with ${itemCount} items.`,
        feedTitle: feed.title,
        itemCount
      });
      successCount++;
    } catch (err) {
      logger.error(logger.categories.SMART_MIRROR, `News feed test failed for ${trimmedUrl}: ${err.message}`);
      
      let errorMessage = 'Failed to fetch news feed.';
      let errorType = 'Connection Failed';
      
      if (err.message.includes('Status code 401')) {
        errorType = 'Unauthorized';
        errorMessage = 'Authentication required for this feed.';
      } else if (err.message.includes('Status code 403')) {
        errorType = 'Access Denied';
        errorMessage = 'Access to the news feed is forbidden.';
      } else if (err.message.includes('Status code 404')) {
        errorType = 'Not Found';
        errorMessage = 'News feed not found at this URL.';
      } else if (err.message.includes('Status code 5')) {
        errorType = 'Server Error';
        errorMessage = 'The news server is currently unavailable.';
      } else if (err.message.includes('ENOTFOUND') || err.message.includes('ECONNREFUSED')) {
        errorType = 'Cannot Reach Server';
        errorMessage = 'Could not connect to the news server.';
      } else if (err.message.includes('timeout') || err.message.includes('ETIMEDOUT')) {
        errorType = 'Connection Timeout';
        errorMessage = 'Connection timed out while fetching the feed.';
      } else if (err.message.includes('Invalid RSS') || err.message.includes('parse')) {
        errorType = 'Invalid Feed Format';
        errorMessage = 'The feed is not in a valid RSS/Atom format.';
      }
      
      results.push({
        url: trimmedUrl,
        success: false,
        error: errorType,
        message: errorMessage
      });
      errorCount++;
    }
  }
  
  const overallSuccess = successCount > 0 && errorCount === 0;
  const message = errorCount === 0
    ? `Successfully tested ${successCount} news feed(s).`
    : `Tested ${successCount + errorCount} feed(s): ${successCount} successful, ${errorCount} failed.`;
  
  return {
    success: overallSuccess,
    message,
    results,
    summary: {
      total: successCount + errorCount,
      successful: successCount,
      failed: errorCount
    }
  };
}

// Test Home Assistant media connection
async function testHomeAssistantMedia(url, token, entityIds) {
  logger.info(logger.categories.SMART_MIRROR, `Testing Home Assistant media connection to ${url}`);
  
  if (!url || !token) {
    return {
      success: false,
      error: 'Missing Configuration',
      message: 'Home Assistant URL and access token are required.'
    };
  }
  
  if (!url.trim()) {
    return {
      success: false,
      error: 'Invalid URL',
      message: 'Home Assistant URL cannot be empty.'
    };
  }
  
  if (!token.trim()) {
    return {
      success: false,
      error: 'Invalid Token',
      message: 'Home Assistant access token cannot be empty.'
    };
  }
  
  // Validate URL format
  try {
    new URL(url);
  } catch (err) {
    return {
      success: false,
      error: 'Malformed URL',
      message: 'The Home Assistant URL format is invalid. Use format: http://hostname:port'
    };
  }
  
  try {
    // Test basic connection first
    const apiUrl = `${url.replace(/\/$/, '')}/api/`;
    logger.info(logger.categories.SMART_MIRROR, `Testing Home Assistant API: ${apiUrl}`);
    
    const response = await axios.get(apiUrl, {
      ...HOME_ASSISTANT_AXIOS_CONFIG,
      headers: {
        ...HOME_ASSISTANT_AXIOS_CONFIG.headers,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    if (response.status === 200) {
      logger.success(logger.categories.SMART_MIRROR, 'Home Assistant API connection successful');
      
      // If entity IDs are provided, test fetching their states
      if (entityIds && entityIds.length > 0) {
        const statesUrl = `${url.replace(/\/$/, '')}/api/states`;
        const statesResponse = await axios.get(statesUrl, {
          ...HOME_ASSISTANT_AXIOS_CONFIG,
          headers: {
            ...HOME_ASSISTANT_AXIOS_CONFIG.headers,
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        });
        
        const allStates = statesResponse.data;
        const foundEntities = entityIds.filter(id => 
          allStates.some(state => state.entity_id === id.trim())
        );
        
        const mediaPlayers = foundEntities.filter(id => id.startsWith('media_player.'));
        
        return {
          success: true,
          message: `Successfully connected to Home Assistant. Found ${foundEntities.length} of ${entityIds.length} configured entities (${mediaPlayers.length} media players).`,
          data: {
            homeAssistantVersion: response.data.message || 'Unknown',
            totalEntities: allStates.length,
            foundEntities: foundEntities.length,
            configuredEntities: entityIds.length,
            mediaPlayers: mediaPlayers.length
          }
        };
      }
      
      return {
        success: true,
        message: 'Successfully connected to Home Assistant.',
        data: {
          homeAssistantVersion: response.data.message || 'Unknown'
        }
      };
    }
    
    return {
      success: false,
      error: 'Unexpected Response',
      message: `Received HTTP ${response.status} from Home Assistant.`
    };
  } catch (err) {
    logger.error(logger.categories.SMART_MIRROR, `Home Assistant test failed: ${err.message}`);
    
    if (err.response) {
      if (err.response.status === 401) {
        return {
          success: false,
          error: 'Invalid Access Token',
          message: 'The access token is invalid or expired. Please create a new long-lived access token in Home Assistant.'
        };
      } else if (err.response.status === 403) {
        return {
          success: false,
          error: 'Access Denied',
          message: 'The access token does not have permission to access the API.'
        };
      } else if (err.response.status === 404) {
        return {
          success: false,
          error: 'Not Found',
          message: 'Home Assistant API not found at this URL. Check the URL and port number.'
        };
      } else if (err.response.status >= 500) {
        return {
          success: false,
          error: 'Server Error',
          message: 'Home Assistant server is experiencing errors.'
        };
      }
      return {
        success: false,
        error: `HTTP ${err.response.status}`,
        message: `Received error ${err.response.status} from Home Assistant.`
      };
    }
    
    if (err.code === 'ENOTFOUND') {
      return {
        success: false,
        error: 'Host Not Found',
        message: 'Could not resolve the Home Assistant hostname. Check the URL.'
      };
    }
    
    if (err.code === 'ECONNREFUSED') {
      return {
        success: false,
        error: 'Connection Refused',
        message: 'Connection refused by Home Assistant. Check the URL and port number, and ensure Home Assistant is running.'
      };
    }
    
    if (err.code === 'ETIMEDOUT' || err.code === 'ECONNABORTED') {
      return {
        success: false,
        error: 'Connection Timeout',
        message: 'Connection to Home Assistant timed out. Check the URL and network connectivity.'
      };
    }
    
    return {
      success: false,
      error: 'Connection Failed',
      message: `Failed to connect to Home Assistant: ${err.message}`
    };
  }
}

// Fetch timezone information for a location
async function fetchLocationTimezone(apiKey, location) {
  logger.debug(logger.categories.SMART_MIRROR, `Fetching timezone info for location: ${location}`);
  
  if (!apiKey || !location) {
    const errorMsg = 'API key and location are required for timezone';
    logger.warning(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
  
  try {
    // Use OpenWeatherMap API to get coordinates and timezone offset
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)}&appid=${apiKey}`;
    logger.info(logger.categories.SMART_MIRROR, `Fetching timezone from OpenWeatherMap API for location: ${location}`);
    
    const response = await axios.get(url, { timeout: 10000 });
    const data = response.data;
    
    const timezoneData = {
      location: data.name,
      country: data.sys.country,
      timezoneOffset: data.timezone, // Offset in seconds from UTC
      lat: data.coord.lat,
      lon: data.coord.lon
    };
    
    logger.success(logger.categories.SMART_MIRROR, `Timezone data fetched successfully for ${data.name}: UTC${data.timezone >= 0 ? '+' : ''}${data.timezone / 3600}`);
    return { success: true, data: timezoneData };
  } catch (err) {
    const errorMsg = `Failed to fetch timezone: ${err.response?.data?.message || err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}

// Fetch destination weather by coordinates for drive-time events.
// Returns temp, weather icon code, UV index (if available), rain flag, and precip chance.
// temp/icon/condition reflect the forecast slot nearest to the event time so that the
// displayed conditions are contextually accurate for the scheduled arrival.
// hasRain covers any rain during the entire event day, not just the event slot.
// Results are cached for 30 minutes.
async function fetchDestinationWeatherByCoords(lat, lon, weatherApiKey, units = 'imperial', eventDateStr = null, eventTimestamp = null, eventEndTimestamp = null) {
  if (!weatherApiKey) return null;

  // Bucket event time to nearest 3-hour interval for a stable cache key
  const timeBucket = eventTimestamp ? Math.floor(eventTimestamp / (3 * 60 * 60 * 1000)) : 'now';
  const endBucket = eventEndTimestamp
    ? Math.floor(eventEndTimestamp / (3 * 60 * 60 * 1000))
    : '';
  const cacheKey = `${lat.toFixed(4)},${lon.toFixed(4)}:${eventDateStr || 'today'}:${timeBucket}${endBucket ? `:${endBucket}` : ''}`;
  const cached = driveTimeCache.weather[cacheKey];
  if (cached && (Date.now() - cached.timestamp) < DRIVE_TIME_WEATHER_TTL) {
    logger.debug(logger.categories.SMART_MIRROR, `Drive-time: using cached destination weather for ${cacheKey}`);
    return cached;
  }

  try {
    const result = {
      temp: null,
      tempMin: null,
      tempMax: null,
      tempAtEnd: null,
      icon: '',
      condition: '',
      uvIndex: null,
      hasRain: false,
      precipChance: 0,
      isForecast: false,
      isFallback: false,
      units,
      timestamp: Date.now()
    };

    // Fetch UV index (OWM 2.5 UV endpoint, free tier — current only)
    try {
      const uviUrl = `https://api.openweathermap.org/data/2.5/uvi?lat=${lat}&lon=${lon}&appid=${weatherApiKey}`;
      const uviResponse = await axios.get(uviUrl, { timeout: 8000 });
      if (typeof uviResponse.data?.value === 'number') {
        // Round to one decimal place (e.g. 3.7)
        result.uvIndex = Math.round(uviResponse.data.value * 10) / 10;
      }
    } catch (uviErr) {
      // UV index is best-effort; log at debug level and continue without it
      logger.debug(logger.categories.SMART_MIRROR, `Drive-time: UV index unavailable for ${lat},${lon}: ${uviErr.message}`);
    }

    // Primary: use the 5-day / 3-hour forecast to obtain event-time conditions and
    // check for any rain across the entire event day.
    try {
      const targetDate = eventDateStr || new Date().toISOString().split('T')[0];
      const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${weatherApiKey}&units=${units}&cnt=${FORECAST_ITEM_COUNT}`;
      const forecastResponse = await axios.get(forecastUrl, { timeout: 10000 });
      const forecastItems = forecastResponse.data?.list || [];

      // All slots on the event day — used for the day-wide rain alert
      const dayItems = forecastItems.filter(item => {
        const itemDate = new Date(item.dt * 1000).toISOString().split('T')[0];
        return itemDate === targetDate;
      });

      if (dayItems.length > 0) {
        // Day-wide rain check: flag if any slot has a rain condition or high precip probability
        const maxPop = Math.max(...dayItems.map(item => item.pop || 0));
        result.precipChance = Math.round(maxPop * 100);
        const rainConditions = ['Rain', 'Drizzle', 'Thunderstorm'];
        result.hasRain = dayItems.some(item =>
          rainConditions.includes(item.weather[0]?.main) || (item.pop || 0) >= RAIN_PROBABILITY_THRESHOLD
        );

        // Pick the forecast slot closest to the event time for temp/icon/condition
        let eventItem;
        if (eventTimestamp) {
          const eventSec = eventTimestamp / 1000;
          eventItem = dayItems.reduce((best, item) =>
            Math.abs(item.dt - eventSec) < Math.abs(best.dt - eventSec) ? item : best
          );
        } else {
          // No specific time — fall back to the midday slot
          eventItem = dayItems[Math.floor(dayItems.length / 2)] || dayItems[0];
        }

        result.temp = Math.round(eventItem.main.temp);
        result.icon = eventItem.weather[0]?.icon || '';
        result.condition = eventItem.weather[0]?.main || '';
        result.isForecast = true;

        // Range logic: if an event end time is provided, collect forecast items
        // that span the event window and compute min/max/end temperatures.
        if (eventEndTimestamp && eventTimestamp) {
          const startSec = eventTimestamp / 1000;
          const endSec = eventEndTimestamp / 1000;
          const SLOT_TOLERANCE = 3 * 60 * 60; // 3-hour slot width

          let rangeItems = forecastItems.filter(item =>
            item.dt >= startSec - SLOT_TOLERANCE && item.dt <= endSec + SLOT_TOLERANCE
          );

          if (rangeItems.length === 0) {
            rangeItems = [eventItem];
          }

          // Find the forecast item closest to the event end time
          const endItem = forecastItems.reduce((best, item) =>
            Math.abs(item.dt - endSec) < Math.abs(best.dt - endSec) ? item : best,
            forecastItems[0]
          );

          // Ensure the start item and end item are always included in the range
          if (!rangeItems.includes(eventItem)) rangeItems.unshift(eventItem);
          if (!rangeItems.includes(endItem)) rangeItems.push(endItem);

          const rangeTemps = rangeItems.map(item => Math.round(item.main.temp));
          result.tempMin = Math.min(...rangeTemps);
          result.tempMax = Math.max(...rangeTemps);
          result.tempAtEnd = Math.round(endItem.main.temp);

          // Update rain/precip to cover the full event window
          const rainConditions = ['Rain', 'Drizzle', 'Thunderstorm'];
          const rangeHasRain = rangeItems.some(item =>
            rainConditions.includes(item.weather[0]?.main) || (item.pop || 0) >= RAIN_PROBABILITY_THRESHOLD
          );
          result.hasRain = result.hasRain || rangeHasRain;
          const rangeMaxPop = Math.max(...rangeItems.map(item => item.pop || 0));
          result.precipChance = Math.max(result.precipChance, Math.round(rangeMaxPop * 100));
        }
      }
    } catch (forecastErr) {
      logger.debug(logger.categories.SMART_MIRROR, `Drive-time: forecast unavailable for ${lat},${lon}: ${forecastErr.message}`);
    }

    // Fallback: if the forecast did not cover the event date (e.g. > 5 days out),
    // use the current-conditions endpoint to at least show a temperature and icon.
    // All three presentation fields (temp/icon/condition) come from the same source.
    if (result.temp === null) {
      try {
        const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${weatherApiKey}&units=${units}`;
        const weatherResponse = await axios.get(weatherUrl, { timeout: 10000 });
        const wd = weatherResponse.data;
        result.temp = Math.round(wd.main.temp);
        result.icon = wd.weather[0]?.icon || '';
        result.condition = wd.weather[0]?.main || '';
        result.isForecast = false;
        result.isFallback = true;
      } catch (curErr) {
        logger.debug(logger.categories.SMART_MIRROR, `Drive-time: current weather fallback failed for ${lat},${lon}: ${curErr.message}`);
      }
    }

    if (result.temp === null) {
      return null;
    }

    driveTimeCache.weather[cacheKey] = result;
    logger.debug(logger.categories.SMART_MIRROR,
      `Drive-time: destination weather ${lat},${lon} → ${result.temp}°, rain:${result.hasRain}, UV:${result.uvIndex}, forecast:${result.isForecast}`);
    return result;
  } catch (err) {
    logger.debug(logger.categories.SMART_MIRROR, `Drive-time: destination weather fetch failed for ${lat},${lon}: ${err.message}`);
    return null;
  }
}

function _classifyDriveTimeLocation(location) {
  if (!location || !location.trim()) {
    return { isPhysical: false, confidence: null, cleanedLocation: '', reason: 'missing' };
  }

  const trimmed = location.trim();
  const cleanedLocation = trimmed.replace(DRIVE_TIME_URL_PATTERN, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanedLocation) {
    return { isPhysical: false, confidence: null, cleanedLocation: '', reason: 'url-only' };
  }

  const hasStreetNumber = /\b\d+\s+[A-Za-z0-9]/.test(cleanedLocation);
  const hasStreetType = DRIVE_TIME_STREET_TYPE_PATTERN.test(cleanedLocation);
  const hasZipCode = DRIVE_TIME_ZIP_PATTERN.test(cleanedLocation);
  const hasCityState = DRIVE_TIME_CITY_STATE_PATTERN.test(cleanedLocation);
  const hasIntersection = DRIVE_TIME_INTERSECTION_PATTERN.test(cleanedLocation);
  const hasLandmarkHint = LANDMARK_PATTERNS.some(pattern => pattern.test(cleanedLocation));
  const hasPhysicalHint = hasStreetNumber || hasStreetType || hasZipCode || hasCityState || hasIntersection || hasLandmarkHint;

  if (DRIVE_TIME_VIRTUAL_LOCATION_PATTERN.test(trimmed) && !hasPhysicalHint) {
    return { isPhysical: false, confidence: null, cleanedLocation: '', reason: 'virtual' };
  }

  if (!hasPhysicalHint || (!hasStreetNumber && !hasStreetType && !hasIntersection && !hasLandmarkHint)) {
    return { isPhysical: false, confidence: null, cleanedLocation, reason: 'not-physical' };
  }

  const confidence = (hasStreetNumber && (hasStreetType || hasZipCode || hasCityState))
    ? 'high'
    : 'low';

  return {
    isPhysical: true,
    confidence,
    cleanedLocation,
    reason: confidence === 'high' ? 'full-address' : 'partial-address'
  };
}

// Geocode an address using TomTom Search API
// Results are cached for 24 hours to minimise API usage
async function geocodeAddressTomTom(address, apiKey) {
  const normalizedKey = address.toLowerCase().trim();
  const cached = driveTimeCache.geocode[normalizedKey];
  if (cached && (Date.now() - cached.timestamp) < DRIVE_TIME_GEOCODE_TTL) {
    logger.debug(logger.categories.SMART_MIRROR, `Drive-time: using cached geocode for "${address}"`);
    return cached;
  }

  const encodedAddress = encodeURIComponent(address);
  const url = `https://api.tomtom.com/search/2/geocode/${encodedAddress}.json?key=${apiKey}&limit=1`;
  logger.debug(logger.categories.SMART_MIRROR, `Drive-time: geocoding address "${address}"`);

  const response = await axios.get(url, { timeout: 10000 });
  const results = response.data?.results;
  if (!results || results.length === 0) {
    logger.debug(logger.categories.SMART_MIRROR, `Drive-time: no geocode results for "${address}"`);
    return null;
  }

  const { lat, lon } = results[0].position;
  const result = { lat, lon, timestamp: Date.now() };
  driveTimeCache.geocode[normalizedKey] = result;
  logger.debug(logger.categories.SMART_MIRROR, `Drive-time: geocoded "${address}" → ${lat}, ${lon}`);
  return result;
}

// Get route information using TomTom Routing API with live or forecasted traffic.
// Pass an ISO 8601 local datetime string (YYYY-MM-DDThh:mm:ss) as departAt to request
// forecasted traffic conditions; omit it (or pass null) for live traffic.
// Results are cached for 30 minutes to balance freshness and API usage.
async function getRouteTomTom(originLat, originLon, destLat, destLon, apiKey, departAt = null) {
  const cacheKey = `${originLat.toFixed(5)},${originLon.toFixed(5)}:${destLat.toFixed(5)},${destLon.toFixed(5)}${departAt ? `:${departAt}` : ''}`;
  const cached = driveTimeCache.routes[cacheKey];
  if (cached && (Date.now() - cached.timestamp) < DRIVE_TIME_ROUTE_TTL) {
    logger.debug(logger.categories.SMART_MIRROR, `Drive-time: using cached route for ${cacheKey}`);
    return cached;
  }

  let url = `https://api.tomtom.com/routing/1/calculateRoute/${originLat},${originLon}:${destLat},${destLon}/json?key=${apiKey}&traffic=true`;
  if (departAt) {
    url += `&departAt=${encodeURIComponent(departAt)}`;
  }
  logger.debug(logger.categories.SMART_MIRROR, `Drive-time: fetching route ${originLat},${originLon} → ${destLat},${destLon}${departAt ? ` (departAt ${departAt})` : ''}`);

  const response = await axios.get(url, { timeout: 15000 });
  const routes = response.data?.routes;
  if (!routes || routes.length === 0) {
    logger.debug(logger.categories.SMART_MIRROR, 'Drive-time: no routes returned from TomTom API');
    return null;
  }

  const summary = routes[0].summary;
  const result = {
    travelTimeSeconds: summary.travelTimeInSeconds,
    trafficDelaySeconds: summary.trafficDelayInSeconds || 0,
    timestamp: Date.now()
  };
  driveTimeCache.routes[cacheKey] = result;
  logger.debug(logger.categories.SMART_MIRROR,
    `Drive-time: route fetched: ${Math.round(result.travelTimeSeconds / 60)} min travel, ${Math.round(result.trafficDelaySeconds / 60)} min delay`);
  return result;
}

// Fetch drive times for calendar events in the next two days using TomTom API.
// Optionally enriches each event with destination weather when weatherApiKey is provided.
async function fetchDriveTimes(calendarUrls, tomtomApiKey, homeAddress, weatherApiKey = null, units = 'imperial') {
  if (!tomtomApiKey || !homeAddress) {
    const missing = !tomtomApiKey ? 'TomTom API key' : 'home address';
    logger.warning(logger.categories.SMART_MIRROR, `Drive-time: ${missing} not configured`);
    return { success: false, error: `${missing} not configured`, events: [] };
  }

  if (!calendarUrls || calendarUrls.length === 0) {
    logger.debug(logger.categories.SMART_MIRROR, 'Drive-time: no calendar URLs configured');
    return { success: true, events: [] };
  }

  // Fetch calendar events (uses existing cache)
  const calendarResult = await fetchCalendarEvents(calendarUrls);
  if (!calendarResult.success) {
    logger.warning(logger.categories.SMART_MIRROR, `Drive-time: calendar fetch failed - ${calendarResult.error}`);
    return { success: false, error: 'Could not fetch calendar events', events: [] };
  }

  // Filter to events in the next 2 days that have a plausible physical location
  const now = new Date();
  const twoDaysEnd = new Date(now);
  twoDaysEnd.setDate(twoDaysEnd.getDate() + 2);
  twoDaysEnd.setHours(23, 59, 59, 999);

  const eventsWithLocation = (calendarResult.events || [])
    .map(event => {
      const start = new Date(event.start);
      if (!(start >= now && start <= twoDaysEnd)) {
        return null;
      }

      const locationInfo = _classifyDriveTimeLocation(event.location);
      if (!locationInfo.isPhysical) {
        return null;
      }

      return {
        ...event,
        driveTimeLocation: locationInfo.cleanedLocation,
        driveTimeLocationConfidence: locationInfo.confidence
      };
    })
    .filter(Boolean)
    .slice(0, 5); // Cap at 5 to limit API calls

  if (eventsWithLocation.length === 0) {
    logger.debug(logger.categories.SMART_MIRROR, 'Drive-time: no events with locations found in the next 2 days');
    return { success: true, events: [] };
  }

  // Geocode the home address (cached for 24 hours)
  let homeCoords;
  try {
    homeCoords = await geocodeAddressTomTom(homeAddress, tomtomApiKey);
  } catch (err) {
    logger.error(logger.categories.SMART_MIRROR, `Drive-time: failed to geocode home address: ${err.message}`);
    return { success: false, error: `Could not geocode home address: ${err.message}`, events: [] };
  }

  if (!homeCoords) {
    return { success: false, error: 'Home address location could not be found', events: [] };
  }

  const eventsWithDriveTimes = [];

  for (const event of eventsWithLocation) {
    try {
      const destCoords = await geocodeAddressTomTom(event.driveTimeLocation, tomtomApiKey);
      if (!destCoords) {
        logger.debug(logger.categories.SMART_MIRROR, `Drive-time: skipping "${event.title}" – location not geocodable`);
        continue;
      }

      const startDate = new Date(event.start);
      // For future events, request forecasted traffic at departure time; fall back to
      // live traffic if the event time has already passed.
      // TomTom's departAt parameter expects a timezone-naive ISO 8601 string
      // (YYYY-MM-DDThh:mm:ss). We use the UTC representation of the event time,
      // which is adequate for routing forecasts when exact local timezone is
      // unavailable from the calendar data.
      const departAt = startDate > now ? startDate.toISOString().substring(0, 19) : null;

      const routeInfo = await getRouteTomTom(
        homeCoords.lat, homeCoords.lon,
        destCoords.lat, destCoords.lon,
        tomtomApiKey,
        departAt
      );

      if (routeInfo) {
        // Calculate daysFromNow using calendar day boundaries (midnight-to-midnight)
        // so "Today" covers the whole current day and "Tomorrow" covers the next full day.
        const startOfToday = new Date(now);
        startOfToday.setHours(0, 0, 0, 0);
        const startOfEventDay = new Date(startDate);
        startOfEventDay.setHours(0, 0, 0, 0);
        const daysFromNow = Math.round((startOfEventDay - startOfToday) / (1000 * 60 * 60 * 24));
        const travelMinutes = Math.round(routeInfo.travelTimeSeconds / 60);
        const delayMinutes = Math.round(routeInfo.trafficDelaySeconds / 60);

        // Fetch destination weather when a weather API key is available.
        // Pass the event start timestamp so the nearest forecast slot is used.
        // Also pass the end timestamp (if same-day, non-all-day event) for range weather.
        const eventDateStr = startDate.toISOString().split('T')[0];
        const endDate = event.end ? new Date(event.end) : null;
        const endDateStr = endDate ? endDate.toISOString().split('T')[0] : null;
        // Only compute a range when the event has a non-all-day end time on the same calendar day
        const eventEndTimestamp = (endDate && !event.isAllDay && endDateStr === eventDateStr)
          ? endDate.getTime()
          : null;
        const destWeather = weatherApiKey
          ? await fetchDestinationWeatherByCoords(destCoords.lat, destCoords.lon, weatherApiKey, units, eventDateStr, startDate.getTime(), eventEndTimestamp)
          : null;

        eventsWithDriveTimes.push({
          title: event.title || 'Event',
          location: event.driveTimeLocation,
          startTime: event.start,
          endTime: event.end || null,
          daysFromNow,
          travelTimeMinutes: travelMinutes,
          trafficDelayMinutes: delayMinutes,
          hasTrafficDelay: routeInfo.trafficDelaySeconds > NOTABLE_TRAFFIC_DELAY_SECONDS,
          locationConfidence: event.driveTimeLocationConfidence,
          isApproximateLocation: event.driveTimeLocationConfidence === 'low',
          weather: destWeather
        });

        logger.debug(logger.categories.SMART_MIRROR,
          `Drive-time: "${event.title}" → ${travelMinutes} min travel, ${delayMinutes} min delay`);
      }
    } catch (err) {
      logger.warning(logger.categories.SMART_MIRROR,
        `Drive-time: error calculating route for "${event.title}": ${err.message}`);
    }
  }

  logger.success(logger.categories.SMART_MIRROR,
    `Drive-time: calculated times for ${eventsWithDriveTimes.length} event(s)`);

  return {
    success: true,
    events: eventsWithDriveTimes,
    homeAddress
  };
}

// Test TomTom API connectivity using a simple geocode request
async function testTomTomConnection(apiKey) {
  if (!apiKey) {
    return { success: false, error: 'API key is required' };
  }

  try {
    const testAddress = encodeURIComponent('New York, NY, USA');
    const url = `https://api.tomtom.com/search/2/geocode/${testAddress}.json?key=${apiKey}&limit=1`;
    logger.info(logger.categories.SMART_MIRROR, 'Testing TomTom API connection');

    const response = await axios.get(url, { timeout: 10000 });

    if (response.data?.results?.length > 0) {
      const sample = response.data.results[0].address?.freeformAddress || 'OK';
      logger.success(logger.categories.SMART_MIRROR, 'TomTom API connection successful');
      return { success: true, message: 'TomTom API connection successful', sampleResult: sample };
    }

    return { success: false, error: 'No results returned – check API key validity' };
  } catch (err) {
    const status = err.response?.status;
    let errorMessage = err.message;
    if (status === 403) {
      errorMessage = 'Invalid API key or access denied (403)';
    } else if (status === 429) {
      errorMessage = 'API quota exceeded (429)';
    }
    logger.error(logger.categories.SMART_MIRROR, `TomTom API test failed: ${errorMessage}`);
    return { success: false, error: errorMessage };
  }
}

// Search Home Assistant entities that look like battery sensors
// Returns a list of candidate entities matching the keyword
async function searchHomeAssistantBatteryEntities(haUrl, haToken, keyword) {
  if (!haUrl || !haToken) {
    return { success: false, error: 'Home Assistant URL and token are required' };
  }

  try {
    const baseUrl = haUrl.replace(/\/$/, '');
    const response = await axios.get(`${baseUrl}/api/states`, {
      ...HOME_ASSISTANT_AXIOS_CONFIG,
      headers: {
        ...HOME_ASSISTANT_AXIOS_CONFIG.headers,
        'Authorization': `Bearer ${haToken}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    const allStates = response.data || [];
    const kw = (keyword || '').toLowerCase().trim();

    // Filter entities that are battery-related:
    // - device_class === 'battery' (numeric level)
    // - device_class === 'battery_charging' (binary_sensor)
    // - entity_id or friendly_name contains "battery"
    const batteryEntities = allStates.filter(entity => {
      const attrs = entity.attributes || {};
      const deviceClass = (attrs.device_class || '').toLowerCase();
      const entityId = (entity.entity_id || '').toLowerCase();
      const friendlyName = (attrs.friendly_name || '').toLowerCase();

      const isBattery = deviceClass === 'battery' ||
                        deviceClass === 'battery_charging' ||
                        entityId.includes('battery') ||
                        friendlyName.includes('battery') ||
                        entityId.includes('charging');

      if (!isBattery) return false;
      if (!kw) return true;
      return entityId.includes(kw) || friendlyName.includes(kw);
    }).map(entity => ({
      entityId: entity.entity_id,
      friendlyName: entity.attributes?.friendly_name || entity.entity_id,
      state: entity.state,
      deviceClass: entity.attributes?.device_class || null,
      unitOfMeasurement: entity.attributes?.unit_of_measurement || null
    }));

    return { success: true, entities: batteryEntities };
  } catch (err) {
    const errorMsg = `Failed to search Home Assistant entities: ${err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}

// Fetch battery & charging state for all tracked devices in the battery sub-widget
// trackedDevices: array of { entityId, groupName, friendlyName, lowBatteryThreshold, showWhenCharging, showWhenFull, showWhenLow, chargingEntityId }
// groupName: explicit admin-set device group name (highest priority for display)
// friendlyName: legacy fallback (used only when HA entity name is unavailable)
// When the HA entity is reachable its attrs.friendly_name is auto-used unless groupName overrides it.
async function fetchHomeAssistantBatteryDevices(haUrl, haToken, trackedDevices) {
  if (!haUrl || !haToken || !trackedDevices || trackedDevices.length === 0) {
    return { success: false, error: 'Home Assistant URL, token, and tracked devices are required' };
  }

  try {
    const baseUrl = haUrl.replace(/\/$/, '');

    // Collect all entity IDs we need to fetch (battery + optional charging sensors)
    const entityIdsNeeded = new Set();
    trackedDevices.forEach(device => {
      if (device.entityId) entityIdsNeeded.add(device.entityId);
      if (device.chargingEntityId) entityIdsNeeded.add(device.chargingEntityId);
    });

    // Fetch all states at once for efficiency
    const response = await axios.get(`${baseUrl}/api/states`, {
      ...HOME_ASSISTANT_AXIOS_CONFIG,
      headers: {
        ...HOME_ASSISTANT_AXIOS_CONFIG.headers,
        'Authorization': `Bearer ${haToken}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    const allStates = response.data || [];
    const stateMap = {};
    allStates.forEach(entity => {
      stateMap[entity.entity_id] = entity;
    });

    const devices = trackedDevices.map(device => {
      const entityState = stateMap[device.entityId];
      if (!entityState) {
        return {
          entityId: device.entityId,
          friendlyName: device.groupName || device.friendlyName || device.entityId,
          available: false,
          batteryLevel: null,
          isCharging: false,
          isFull: false,
          isLow: false,
          state: 'unavailable',
          lastUpdated: null,
          connectionError: 'Entity not found in Home Assistant',
          lowBatteryThreshold: device.lowBatteryThreshold || 25,
          showWhenCharging: device.showWhenCharging !== false,
          showWhenFull: device.showWhenFull !== false,
          showWhenLow: device.showWhenLow !== false
        };
      }

      const attrs = entityState.attributes || {};
      const rawState = entityState.state;
      const lastUpdated = entityState.last_updated || null;
      const deviceClass = (attrs.device_class || '').toLowerCase();

      // Treat HA 'unavailable' or 'unknown' states as connection errors
      if (rawState === 'unavailable' || rawState === 'unknown') {
        return {
          entityId: device.entityId,
          friendlyName: device.groupName || attrs.friendly_name || device.friendlyName || device.entityId,
          available: false,
          batteryLevel: null,
          isCharging: false,
          isFull: false,
          isLow: false,
          state: rawState,
          lastUpdated,
          connectionError: 'Device may be offline or unreachable',
          lowBatteryThreshold: device.lowBatteryThreshold || 25,
          showWhenCharging: device.showWhenCharging !== false,
          showWhenFull: device.showWhenFull !== false,
          showWhenLow: device.showWhenLow !== false
        };
      }

      // Determine battery level
      let batteryLevel = null;
      if (deviceClass === 'battery' || attrs.unit_of_measurement === '%') {
        const parsed = parseFloat(rawState);
        if (!isNaN(parsed)) batteryLevel = Math.round(parsed);
      } else if (deviceClass !== 'battery_charging') {
        // Try numeric parse as a fallback
        const parsed = parseFloat(rawState);
        if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) batteryLevel = Math.round(parsed);
      }

      // Determine charging state
      let isCharging = false;
      if (device.chargingEntityId && stateMap[device.chargingEntityId]) {
        const chargingState = stateMap[device.chargingEntityId].state;
        isCharging = chargingState === 'on' || chargingState === 'true' || chargingState === 'charging';
      } else if (deviceClass === 'battery_charging') {
        isCharging = rawState === 'on' || rawState === 'true';
        batteryLevel = null; // This entity is a charging indicator, not a level
      } else if (typeof attrs.battery_charging === 'boolean') {
        isCharging = attrs.battery_charging;
      } else if (attrs.charging === true || attrs.battery_state === 'Charging') {
        isCharging = true;
      }

      const lowBatteryThreshold = device.lowBatteryThreshold ?? 25;
      const isFull = batteryLevel !== null && batteryLevel >= 100 && !isCharging;
      const isLow = batteryLevel !== null && batteryLevel <= lowBatteryThreshold && !isCharging;

      // Determine display state
      let displayState = 'normal';
      if (isCharging && batteryLevel !== null && batteryLevel >= 100) {
        displayState = 'full';
      } else if (isCharging) {
        displayState = 'charging';
      } else if (isFull) {
        displayState = 'full';
      } else if (isLow) {
        displayState = 'low';
      }

      return {
        entityId: device.entityId,
        // groupName (admin override) takes highest priority; otherwise auto-use the HA
        // friendly_name so that name changes in Home Assistant are reflected immediately.
        // Fall back to the legacy stored friendlyName, then the raw entity ID.
        friendlyName: device.groupName || attrs.friendly_name || device.friendlyName || device.entityId,
        available: true,
        batteryLevel,
        isCharging,
        isFull: displayState === 'full',
        isLow,
        state: displayState,
        lastUpdated,
        connectionError: null,
        lowBatteryThreshold,
        showWhenCharging: device.showWhenCharging !== false,
        showWhenFull: device.showWhenFull !== false,
        showWhenLow: device.showWhenLow !== false
      };
    });

    // Only include devices that are available and match at least one display scenario
    const visibleDevices = devices.filter(d => {
      if (!d.available) return false;
      if (d.state === 'charging' && d.showWhenCharging) return true;
      if (d.state === 'full' && d.showWhenFull) return true;
      if (d.state === 'low' && d.showWhenLow) return true;
      return false;
    });

    logger.info(logger.categories.SMART_MIRROR, `Battery sub-widget: ${visibleDevices.length} of ${trackedDevices.length} devices visible`);

    // Log a warning for any devices with connection errors so they are discoverable
    const errorDevices = devices.filter(d => d.connectionError);
    if (errorDevices.length > 0) {
      errorDevices.forEach(d => {
        logger.warning(logger.categories.SMART_MIRROR, `Battery sub-widget connection issue — ${d.connectionError}`);
      });
    }

    return {
      success: true,
      devices,
      visibleDevices
    };
  } catch (err) {
    const errorMsg = `Failed to fetch Home Assistant battery devices: ${err.message}`;
    logger.error(logger.categories.SMART_MIRROR, errorMsg);
    return { success: false, error: errorMsg };
  }
}

module.exports = {
  init,
  loadConfig,
  saveConfig,
  getPublicConfig,
  getDefaultConfig,
  calculateCurrentTheme,
  calculateSunTimes,
  fetchCalendarEvents,
  getCalendarCacheStatus,
  refreshCalendarCache,
  fetchNews,
  fetchRegionNews,
  fetchVacationRegionNews,
  fetchCalendarRegionNews,
  fetchWeather,
  fetchForecast,
  getLocalDateKey,
  getDaysFromToday,
  findTempChanges,
  fetchWeatherForDate,
  fetchAirQuality,
  fetchHomeAssistantMedia,
  fetchAllMediaPlayerStates,
  searchHomeAssistantBatteryEntities,
  fetchHomeAssistantBatteryDevices,
  fetchLocationTimezone,
  fetchDriveTimes,
  testWeatherConnection,
  testCalendarFeed,
  testNewsFeed,
  testHomeAssistantMedia,
  testTomTomConnection,
  // Regional news search helpers (exported for testing)
  _classifyAddress,
  _extractAddressComponents,
  _extractState,
  _buildRegionNewsQuery,
  // Export constants for use in other modules
  CACHE_MIN_INTERVAL_MS,
  DEFAULT_CALENDAR_CACHE_TTL,
  CALENDAR_CACHE_BACKOFF_MS,
  DEFAULT_HA_REFRESH_INTERVAL_MS
};
