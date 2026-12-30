# Smart Widget Implementation

## Overview

The **Smart Widget** is an intelligent container widget for the Smart Mirror dashboard that manages and displays multiple sub-widgets based on their content relevance and available space. It provides a flexible way to show dynamic information like weather alerts, upcoming events, and media status without cluttering the dashboard.

## Features

### Core Capabilities

- **Intelligent Content Display**: Only shows sub-widgets when they have active/relevant content
- **Multiple Display Modes**:
  - **Cycle**: Rotates through sub-widgets at a configurable speed
  - **Simultaneous**: Shows multiple sub-widgets at once (configurable maximum)
  - **Priority**: Displays only the highest-priority sub-widget with content
  - **Adaptive**: Stacks small/medium widgets as horizontal tabs vertically; cycles large widgets separately
- **Priority-Based Ordering**: Sub-widgets with lower priority numbers appear first
- **Automatic Updates**: Integrates with the Smart Mirror refresh system
- **Responsive Layout**: Adaptive mode automatically adjusts based on content size

### Initial Sub-Widgets

### Initial Sub-Widgets

1. **🌩️ Extreme Weather** (admin panel grouping for weather-alert sub-widgets):

   - **🌧️ Rain Expected**: Shows if rain is expected in the next 1-5 days
     - **Enhanced Display** (v2.7.0+):
       - Horizontal layout with rain icon and title on left
       - Up to 3 rain day cards displayed side-by-side
       - Each card shows: When, Start time, Duration, Intensity, Precipitation chance
       - Bold blue color scheme with gradient background
       - Animated effects: pulsing container, glowing border, bouncing icon, slide-in cards
     - Rain intensity levels: Light (<50%), Moderate (50-69%), Heavy (≥70%)
     - Duration estimates based on condition and intensity
     - Only appears when rain is in the forecast
     - See [ENHANCED_RAIN_WIDGET.md](./ENHANCED_RAIN_WIDGET.md) for detailed feature documentation

   - **🔥 High Heat**: Shows a heat alert if any of the next 3 forecast days exceeds the configured high temperature threshold
     - Admin sets a maximum high temperature (e.g., 95°F)
     - If any day's forecast high meets or exceeds the threshold, the sub-widget appears
     - Horizontal layout with bold orange color scheme and animated glow
     - Each card shows the day, forecast high, and configured threshold
     - Only appears when the threshold is exceeded

   - **🌡️ Temp Change**: Shows a temperature change alert when consecutive days have a significant shift in high temperature
     - Admin sets a degrees-of-change threshold (e.g., 15°F)
     - Evaluates day-to-day high temp differences across the next 3 days
     - If any change meets or exceeds the threshold, the sub-widget appears
     - Horizontal layout with bold purple color scheme and animated glow
     - Each card shows the day, change amount, direction (warmer/cooler), and both highs
     - Only appears when a significant temperature shift is detected

2. **✈️ Upcoming Vacation**: Displays upcoming vacations from House → Vacation page
   - Shows up to 3 upcoming vacations
   - Displays destination and countdown for each
   - Shows start date for each vacation
   - Only appears when vacations are scheduled
   - Multiple vacations displayed with visual separators

3. **🎵 Home Assistant Media**: Indicates when media is playing
   - Shows artwork, title, and artist
   - Displays playback status and player name
   - Only appears when media is actively playing or paused

4. **🎉 Party**: Displays upcoming party information from Party → Scheduling
   - Shows party countdown (days until party)
   - Displays date and time
   - Shows task completion status
   - Lists guest RSVP summary (coming, pending, not coming)
   - Displays menu item count
   - Shows scheduled events count
   - Only appears when a party date is set and is today or in the future
   - **Special Behavior**: On party day (daysUntil === 0), this widget displays exclusively without cycling to other widgets, ensuring party information is always visible throughout the event

## Configuration

### Admin Interface

Navigate to **Admin → Server → Smart Mirror → Smart Widget** to configure:

#### Widget Settings

- **Enabled**: Turn the Smart Widget on or off
- **Size**: Small, Medium, or Large
- **Grid Position**: X, Y coordinates and width/height on the grid
  - **Tip**: Use the **Interactive Grid Layout Editor** to visually position the Smart Widget
  - The grid editor allows you to drag and resize the Smart Widget on the dashboard layout
  - Changes made in the grid editor automatically update the position fields

#### Display Settings

- **Display Mode**: Choose how sub-widgets are shown
  - **Cycle**: Rotate through sub-widgets one at a time
  - **Simultaneous**: Show multiple at once in a grid
  - **Priority**: Show only highest priority widget
  - **Adaptive**: Stack small/medium widgets as horizontal tabs; cycle large widgets
- **Cycle Speed**: Global default time between rotations (5-60 seconds) - used as fallback
- **Max Simultaneous**: Maximum sub-widgets to show at once (1-4) in simultaneous mode
- **Adaptive Stack Threshold**: In adaptive mode, determines which widgets to stack vs cycle
  - **Small**: Only stack small widgets (rain, media); cycle medium and large
  - **Medium**: Stack small and medium widgets; cycle large widgets (default)
  - **Large**: Stack most widgets; cycle only very large widgets

#### Sub-Widget Configuration

Each sub-widget can be:
- **Enabled/Disabled**: Toggle visibility
- **Priority**: Set display order (1 = highest priority)
- **Cycle Time**: Individual display duration in seconds (5-60) when in cycle mode
  - Each sub-widget can have its own cycle time
  - Example: Rain forecast for 15s, vacation for 10s, media for 8s
  - Allows important information to stay visible longer

The **Extreme Weather** panel groups three weather-alert sub-widgets:
- **Rain Expected**: Standard rain forecast (enabled/priority/cycle time)
- **High Heat**: Set a **Max High Temperature** — the sub-widget appears if any of the next 3 forecast days exceeds it
- **Temp Change**: Set a **Significant Change (degrees)** — the sub-widget appears if the day-to-day high shifts by at least this amount between any two consecutive days in the next 3-day forecast. Days are calendar days at the weather location; today's high may also come from OpenWeatherMap's current weather

#### Shared Configuration

- **OpenWeatherMap API Key**: Required for Extreme Weather (Rain Expected, High Heat, Temp Change)
- **Location**: City name for weather lookups
- **Temperature Units**: Imperial (°F) or Metric (°C) — applies to all Extreme Weather sub-widgets
- **Entity IDs**: Media player entities to monitor (comma-separated)

> **Note:** Home Assistant connection details (URL and access token) are configured once on the main **Settings** page under **Home Assistant Integration**. All widgets and sub-widgets use those global settings.

## API Endpoints

### Public Endpoint (Smart Mirror Access)

#### Get Smart Widget Data
```
GET /api/smart-mirror/smart-widget
```

Returns aggregated sub-widget data with active content only.

**Response:**
```json
{
  "success": true,
  "displayMode": "cycle",
  "cycleSpeed": 10,
  "simultaneousMax": 2,
  "subWidgets": [
    {
      "type": "rainForecast",
      "priority": 1,
      "cycleTime": 15,
      "hasContent": true,
      "data": {
        "hasRain": true,
        "rainDays": [
          {
            "daysFromNow": 2,
            "date": "2026-02-03",
            "description": "Light rain",
            "precipitation": 0.65
          }
        ],
        "location": "Seattle"
      }
    },
    {
      "type": "party",
      "priority": 4,
      "cycleTime": 20,
      "hasContent": true,
      "isPartyDay": true,
      "data": {
        "dateTime": {
          "date": "2026-02-08",
          "startTime": "18:00",
          "endTime": "22:00"
        },
        "daysUntil": 0,
        "phase": "pre-party",
        "name": "Birthday Party",
        "tasks": {
          "total": 10,
          "completed": 8
        }
      }
    }
  ]
}
```

**Note**: The `cycleTime` field specifies how long each sub-widget should display in cycle mode. The `isPartyDay` flag indicates it's the day of the party, which triggers exclusive display behavior.

#### Get Rain Forecast
```
GET /api/smart-mirror/rain-forecast
```

Returns detailed rain forecast for the configured location.

**Response:**
```json
{
  "success": true,
  "hasRain": true,
  "rainDays": [
    {
      "daysFromNow": 2,
      "date": "2026-02-03",
      "description": "Light rain",
      "precipitation": 0.65
    }
  ],
  "location": "Seattle"
}
```

## Frontend Integration

### Display Logic

The Smart Widget automatically:
1. Fetches aggregated sub-widget data from the API
2. Filters out sub-widgets without active content
3. Sorts by priority (lowest number first)
4. Renders based on display mode:
   - **Cycle**: Shows one sub-widget at a time, rotating through them
     - Each widget displays for its configured `cycleTime` duration
     - **Special case**: On party day, only the party widget displays without cycling
   - **Simultaneous**: Shows multiple sub-widgets in a grid
   - **Priority**: Shows only the first (highest priority) sub-widget
   - **Adaptive**: Intelligently stacks or cycles widgets based on content size
     - Small/medium widgets display as horizontally long tabs stacked vertically
     - Large widgets (with extensive content) cycle separately below the stack
     - Provides at-a-glance viewing of compact info while keeping large content accessible

### Adaptive Mode Details

Adaptive mode combines the best of stacking and cycling:

**Content Size Detection:**
- Each sub-widget is automatically classified as `small`, `medium`, or `large` based on its data complexity
- **Small**: Rain forecast, media player (compact icon + text)
- **Medium**: Vacation (depends on number of destinations), party with minimal data
- **Large**: Party widget with extensive content (weather, tasks, invitees, menu, events)

**Stack Threshold Configuration:**
- **Small threshold**: Only stack small widgets; cycle medium and large
- **Medium threshold** (default): Stack small and medium widgets; cycle large
- **Large threshold**: Stack most widgets; cycle only very large

**Layout Behavior:**
- Widgets below the threshold are rendered as horizontally long tabs stacked vertically
- Each stacked widget displays simultaneously for at-a-glance viewing
- Widgets above the threshold cycle in a separate area below the stack
- If all widgets are stackable, no cycling occurs
- If all widgets are cyclable, behaves like normal cycle mode

### Responsive Design

- Stacked widgets use full width of the container (horizontally long tabs)
- Rain day cards wrap to a new row when the container is too narrow to fit them side-by-side, ensuring no horizontal scroll
- The "Rain Expected" title wraps over multiple lines when space is limited
- Vertical scrolling enabled if stacked content exceeds available height
- Maintains party day priority (party widget takes over entirely on party day)

### Cycling Behavior

In cycle and adaptive modes:
- Each sub-widget has its own display duration (`cycleTime` in seconds)
- Widgets without content are automatically skipped
- The widget cycles using a dedicated interval timer
- **Party Day Priority**: When `isPartyDay` is true, only the party widget displays
  - No cycling occurs on party day
  - Other widgets are suppressed
  - Ensures party information is visible throughout the entire day

### Styling

Sub-widgets are rendered with:
- Icon or artwork (if available)
- Title/heading text
- Supporting information
- Consistent spacing and backgrounds

The widget container uses CSS Grid for layout in simultaneous mode, adapting to the number of active sub-widgets.

## Backend Architecture

### Module Structure (`modules/smartmirror.js`)

- `getDefaultWidgets()`: Includes Smart Widget default configuration
- `getDefaultPortraitLayout()`: Defines portrait grid position
- `getDefaultLandscapeLayout()`: Defines landscape grid position

### API Endpoints (`server.js`)

- **Smart Widget Aggregator**: Fetches data from all enabled sub-widgets
- **Rain Forecast**: Analyzes weather forecast for rain
- Sub-widgets leverage existing endpoints (vacation, media, forecast)

### Sub-Widget Integration

Each sub-widget:
1. Checks if it has relevant content to display
2. Returns structured data if content exists
3. Returns null if no content (hidden from display)

## Usage Examples

### Example 1: Cycle Mode with Different Timings
- Rain forecast displays for 15 seconds
- Vacation countdown displays for 10 seconds  
- Media player displays for 8 seconds
- Party countdown displays for 20 seconds (when not party day)
- Widgets without content are skipped automatically

### Example 2: Party Day Behavior
On the day of a scheduled party (daysUntil === 0):
- Only the party widget displays
- No cycling to other widgets occurs
- Party information remains visible throughout the day
- Normal cycling resumes after party day

### Example 3: Simultaneous Mode
Shows both rain forecast and vacation countdown side-by-side if both have content. Cycle time settings are ignored in this mode.

### Example 4: Priority Mode
Shows only the rain forecast if present, otherwise shows vacation, otherwise shows media. Displays the single highest-priority widget with content.

## Testing

Run the test suite:
```bash
node scripts/test-smart-widget.js
```

Tests validate:
- Configuration loading and persistence
- Sub-widget types and priorities
- Layout definitions
- Display mode validation
- Integration with vacation data module

## Security Considerations

- **API Keys**: Weather API keys are encrypted at rest using AES-256-GCM
- **Home Assistant Tokens**: Access tokens are encrypted and never exposed to frontend
- **Admin Only**: Configuration changes require authentication
- **Input Validation**: All user inputs are validated and sanitized

## Best Practices

1. **Priority Management**: Assign priorities based on importance
   - Critical alerts: 1-2
   - Informational: 3-5
   - Nice-to-have: 6-10

2. **Cycle Time Configuration**: Balance visibility with information density
   - Quick glance info (5-8s): Weather alerts, media status
   - Standard info (10-15s): Vacation countdowns, event reminders
   - Detailed info (20-30s): Party details with multiple sections
   - **Important**: Party widget on party day displays exclusively regardless of cycle time

3. **Display Mode Selection**:
   - **Cycle**: Best for 3+ sub-widgets or limited space
     - Allows per-widget timing customization
     - Party day automatically switches to exclusive display
   - **Simultaneous**: Best for 2-3 important items
   - **Priority**: Best for single most important alert

4. **API Keys**: Use the same OpenWeatherMap key as other widgets to save costs

5. **Party Day Planning**: 
   - Set appropriate cycle time for party widget (20-30s recommended for detailed info)
   - On party day, the widget will display exclusively
   - Test before the event to ensure all information displays correctly

6. **Responsive Layout**:
   - All sub-widget tabs resize to fit the Smart Widget container width with no horizontal scroll
   - Rain day cards automatically wrap to additional rows when space is limited
   - The "Rain Expected" title wraps over multiple lines for space savings
   - Party section columns collapse to a single column on narrow containers
   - Position the Smart Widget to span at least 2 grid columns for optimal rain card display

## Future Enhancements

Potential additions:
- Custom sub-widgets via UI
- Animation transitions between cycles
- Tap-to-pause cycling
- Sub-widget templates
- More built-in sub-widgets (traffic, sports scores, etc.)
- Configurable party day display window (e.g., start showing exclusively 1 hour before party starts)

## Troubleshooting

### Smart Widget Not Appearing
- Check that Smart Widget is enabled in admin
- Verify at least one sub-widget is enabled
- Ensure sub-widgets have active content (rain in forecast, vacation scheduled, media playing)

### Rain Forecast Not Showing
- Verify OpenWeatherMap API key is configured
- Check location is correct
- Ensure there's actually rain in the 5-day forecast
- Check Smart Mirror logs for diagnostic messages (see `RAIN_FORECAST_FIX.md` for details)
- Rain is detected when:
  - Weather condition contains "rain", "drizzle", "showers", or "thunderstorm" (case-insensitive), OR
  - Precipitation chance exceeds 30%
- See `RAIN_FORECAST_FIX.md` for complete troubleshooting guide

### Vacation Not Showing
- Add vacation dates in House → Vacation section
- Ensure vacation date is in the future
- Check vacation sub-widget is enabled

### Media Not Showing
- Verify Home Assistant URL and token are correct
- Check entity IDs are valid media players
- Ensure media is actually playing or paused

### Party Not Showing
- Navigate to Admin → Party → Scheduling tab
- Set a party date (must be today or in the future)
- Enable party sub-widget in Admin → Smart Mirror → Smart Widget settings
- Check that Smart Widget itself is enabled
- Verify party date is not in the past
- Review browser console for any JavaScript errors

## Admin Setup Guide

### Using the Interactive Grid Layout Editor

The Smart Widget can be positioned and sized using the Interactive Grid Layout Editor:

1. **Access the Grid Editor**:
   - Navigate to **Admin → Server → Smart Mirror**
   - Scroll to the **Interactive Grid Layout Editor** section at the top of the page

2. **Position the Smart Widget**:
   - Enable the Smart Widget if it's not already enabled
   - The Smart Widget (🧠 icon) will appear on the grid canvas
   - Click and drag the Smart Widget to move it to your desired position
   - The widget will snap to grid cells automatically

3. **Resize the Smart Widget**:
   - Click the Smart Widget to select it (gold border appears)
   - Drag the corner handles to resize the widget
   - The widget can span multiple grid cells (1-4 width, 1-6 height)

4. **Apply and Save Changes**:
   - Click the **"Apply Changes"** button to sync the grid positions to form fields
   - Scroll down and click **"Save Smart Mirror Configuration"** to persist changes
   - Visit the Smart Mirror dashboard to see your new layout

5. **Switch Between Orientations**:
   - Use the **Portrait/Landscape** tabs to configure layouts for different screen orientations
   - Each orientation has independent positioning
   - Changes in one orientation don't affect the other

### Setting Up the Party Sub-Widget

1. **Configure Party Information** (Admin → Party → Scheduling):
   - Set the party date and time (required)
   - Add invitees with RSVP status (optional)
   - Create menu items (optional)
   - Add pre-party tasks (optional)
   - Schedule party events (optional)
   - Click "Save"

2. **Enable Smart Widget** (Admin → Smart Mirror):
   - Scroll to "Smart Widget" section
   - Set "Enabled" to "Yes"
   - Choose display mode (cycle, simultaneous, or priority)
   - Adjust cycle speed if using cycle mode

3. **Enable Party Sub-Widget**:
   - Find "🎉 Party Sub-Widget" section
   - Set "Enabled" to "Yes"
   - Set priority (default: 4, lower = higher priority)
   - Click "Save Smart Mirror Configuration"

4. **Verify Display**:
   - Navigate to `/smart-mirror` in your browser
   - Smart Widget should appear in the configured grid position
   - Party information should display when party date is set

### Error Handling

The party sub-widget includes robust error handling:

- **Missing Party Data**: If no party is configured, the widget simply won't display (no error shown to users)
- **Past Party Date**: Parties that have already occurred are automatically hidden
- **Incomplete Data**: All party fields except date are optional; the widget displays available data gracefully
- **No Active Notifications**: When no sub-widgets have content, shows "No active notifications" message
- **Invalid Configuration**: Server validates all data before sending to client

### QA Steps for Verification

1. **Test with Complete Party Data**:
   - Configure all party fields (date, tasks, invitees, menu, events)
   - Verify all information displays correctly
   - Check countdown shows correct days until party

2. **Test with Minimal Party Data**:
   - Configure only party date
   - Verify widget displays with just date/countdown
   - Confirm no errors for missing optional fields

3. **Test Edge Cases**:
   - Set party date to today → should show "Party Today!" in green
   - Set party date to tomorrow → should show "Party Tomorrow"
   - Set party date to past → widget should not display
   - Remove party date → widget should not display

4. **Test Display Modes**:
   - **Cycle**: Party rotates with other enabled sub-widgets
   - **Simultaneous**: Party displays alongside other sub-widgets
   - **Priority**: Party displays based on priority setting (default: 4)

5. **Test Grid Layout**:
   - Open Admin → Smart Mirror → Grid Editor
   - Verify Smart Widget appears on the grid
   - Drag to reposition, resize as needed
   - Save changes and verify on smart mirror display

### Constraints and Limitations

- **Admin-Only Configuration**: Only admins can configure party data; end users see read-only display
- **Date Requirement**: Party date must be set for widget to display
- **Future Dates Only**: Past parties are automatically hidden
- **Single Party**: Currently shows only one upcoming party (the next scheduled)
- **No Real-time RSVP**: RSVP changes require page refresh to display
- **Grid Position**: Inherits position from Smart Widget container settings

## Version History

- **v2.7.0** (2026-02-08): Per-Widget Cycle Time & Party Day Priority
  - Added individual `cycleTime` configuration for each sub-widget
  - Implemented party day exclusive display (no cycling on party day)
  - Added `isPartyDay` flag to API response
  - Updated admin UI with cycle time fields for each sub-widget
  - Created dedicated cycling interval for proper per-widget timing
  - Enhanced documentation with detailed cycling behavior and examples

- **v2.6.30** (2026-02-17): Rain Forecast Sub-Widget Fix
  - **Fixed critical bug**: Rain Forecast sub-widget not displaying when rain in forecast
  - Root cause: Data structure mismatch between API response and detection logic
  - Fixed data access: `forecastResult.days` (was incorrectly `forecastResult.forecast.days`)
  - Fixed property names: `day.condition` (was incorrectly `day.description`)
  - Fixed data types: `day.precipChance` number (was incorrectly `day.pop` array)
  - Added "showers" keyword to rain detection (rain, drizzle, showers, thunderstorm)
  - Added comprehensive error handling and diagnostic logging
  - Created test suite: `test-rain-forecast-fix.js` (6/6 tests passing)
  - Created documentation: `RAIN_FORECAST_FIX.md` and `RAIN_FORECAST_FIX_SUMMARY.md`
  - Security scan: 0 vulnerabilities (CodeQL)

- **v2.6.6** (2026-02-03): Grid Editor Integration Fix
  - Added Smart Widget to WIDGET_ICONS registry in admin dashboard
  - Smart Widget now appears in Interactive Grid Layout Editor
  - Created comprehensive test suite for grid editor integration (test-smart-widget-grid-editor.js)
  - All 11 tests pass: WIDGET_ICONS registration, form fields validation, dynamic discovery
  - Smart Widget can now be dragged, resized, and positioned using grid editor
  - Resolves issue: "Ensure Smart Widget Displays in Interactive Grid Layout Editor"

- **v2.5.1** (2026-02-03): Party sub-widget integration fix
  - Fixed missing party sub-widget in default configuration
  - Added party sub-widget to default subWidgets array (priority: 4)
  - Updated documentation with party setup guide and QA steps
  - Added troubleshooting section for party widget
  - Documented constraints and error handling

- **v2.5.0** (2026-02-01): Initial Smart Widget implementation
  - Added Smart Widget container with three sub-widgets
  - Implemented cycle, simultaneous, and priority display modes
  - Added rain forecast sub-widget with weather API integration
  - Integrated upcoming vacation sub-widget
  - Added Home Assistant media sub-widget
  - Created admin interface for configuration
  - Added comprehensive testing suite

## Related Documentation

- [PARTY_WIDGET_IMPLEMENTATION.md](PARTY_WIDGET_IMPLEMENTATION.md) - Party widget details
- [HOME_ASSISTANT_MEDIA_WIDGET.md](HOME_ASSISTANT_MEDIA_WIDGET.md) - Media widget setup
- [VACATION_WIDGET.md](VACATION_WIDGET.md) - Vacation widget details
- [SMART_MIRROR_GRID_POSITIONING.md](SMART_MIRROR_GRID_POSITIONING.md) - Grid layout system
- [README.md](README.md) - General Smart Mirror documentation
