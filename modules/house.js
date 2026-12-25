const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { randomUUID, randomBytes, createHash } = require('crypto');
const Tesseract = require('tesseract.js');
const pdfParse = require('pdf-parse');

let config = null;
let medicationAccessTokenSecret = '';
const MAX_MEDICATION_FORECAST_DAYS = 36525;

function generateId() {
  return randomUUID();
}

// Initialize the house module with config
function init(serverConfig) {
  config = serverConfig;
  medicationAccessTokenSecret = '';
  
  // Ensure house data file exists
  ensureHouseDataFile();
}

// Get default house data object
function getDefaultHouseData() {
  return {
    vacation: {
      dates: [],
      travelInfo: "",
      emergencyContact: {
        name: "",
        phone: "",
        email: "",
        relationship: ""
      },
      pets: []
    },
    documentation: {
      documents: [],
      diagrams: [],
      instructions: []
    },
    mediaCenter: {
      devices: [],
      connections: []
    },
    cars: {
      vehicles: []
    },
    bills: {
      bills: []
    },
    lists: {
      categories: [],
      lists: []
    },
    medications: {
      medications: [],
      portalUsers: [],
      assignments: [],
      adherenceRecords: [],
      pillCountAdjustments: [],
      accessTokens: [],
      accessTokenSecret: ""
    }
  };
}

// Get the house data file path
function getHouseDataFilePath() {
  const houseConfig = config?.house || {};
  return houseConfig.dataFilePath || path.join(__dirname, '..', 'config', 'house-data.json');
}

// Create or recreate house data file with default values
function createDefaultHouseDataFile(force = false) {
  const dataFilePath = getHouseDataFilePath();
  
  try {
    // Check if data file exists and force is not set
    if (!force && fs.existsSync(dataFilePath)) {
      return; // File exists and we're not forcing recreation
    }
    
    // Create directory if it doesn't exist
    const dataDir = path.dirname(dataFilePath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    
    // Create default house data
    const defaultData = getDefaultHouseData();
    
    fs.writeFileSync(dataFilePath, JSON.stringify(defaultData, null, 2));
    console.log(`📝 [House] Created default data file: ${dataFilePath}`);
  } catch (error) {
    console.error(`❌ [House] Error creating data file: ${error.message}`);
  }
}

// Ensure the house data file exists with default values
function ensureHouseDataFile() {
  createDefaultHouseDataFile(false);
}

// Load house data from file
function loadHouseData() {
  const dataFilePath = getHouseDataFilePath();
  
  try {
    if (fs.existsSync(dataFilePath)) {
      const data = fs.readFileSync(dataFilePath, 'utf8');
      return JSON.parse(data);
    } else {
      // Create default file if it doesn't exist
      createDefaultHouseDataFile(false);
      return getDefaultHouseData();
    }
  } catch (error) {
    console.error(`❌ [House] Error loading data file: ${error.message}`);
    return getDefaultHouseData();
  }
}

// Save house data to file
function saveHouseData(data) {
  const dataFilePath = getHouseDataFilePath();
  
  try {
    // Create directory if it doesn't exist
    const dataDir = path.dirname(dataFilePath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    
    fs.writeFileSync(dataFilePath, JSON.stringify(data, null, 2));
    console.log(`✅ [House] Data saved successfully: ${dataFilePath}`);
    return { success: true };
  } catch (error) {
    console.error(`❌ [House] Error saving data file: ${error.message}`);
    return { success: false, error: error.message };
  }
}

// Get vacation data
function getVacationData() {
  const data = loadHouseData();
  return data.vacation || getDefaultHouseData().vacation;
}

// Save vacation data
function saveVacationData(vacationData) {
  const data = loadHouseData();
  data.vacation = vacationData;
  return saveHouseData(data);
}

// Get documentation data
function getDocumentationData() {
  const data = loadHouseData();
  return data.documentation || getDefaultHouseData().documentation;
}

// Save documentation data
function saveDocumentationData(documentationData) {
  const data = loadHouseData();
  data.documentation = documentationData;
  return saveHouseData(data);
}

// Add a vacation date
function addVacationDate(vacationDate) {
  const vacation = getVacationData();
  vacation.dates.push({
    id: Date.now().toString(),
    startDate: vacationDate.startDate,
    endDate: vacationDate.endDate,
    destination: vacationDate.destination || "",
    destinations: vacationDate.destinations || [],
    notes: vacationDate.notes || "",
    flights: vacationDate.flights || [],
    flightTrackingEnabled: vacationDate.flightTrackingEnabled || false,
    addToDashboardClock: vacationDate.addToDashboardClock || false,
    clockCity: vacationDate.clockCity || "",
    clockTimezone: vacationDate.clockTimezone || "",
    listIds: vacationDate.listIds || [],
    houseSitting: vacationDate.houseSitting || false,
    dogWatching: vacationDate.dogWatching || { enabled: false, location: "", locationDetails: "", petCareInfo: "" }
  });
  return saveVacationData(vacation);
}

// Update a vacation date
function updateVacationDate(id, vacationDate) {
  const vacation = getVacationData();
  const index = vacation.dates.findIndex(d => d.id === id);
  if (index !== -1) {
    vacation.dates[index] = { ...vacation.dates[index], ...vacationDate, id };
    return saveVacationData(vacation);
  }
  return { success: false, error: 'Vacation date not found' };
}

// Delete a vacation date
function deleteVacationDate(id) {
  const vacation = getVacationData();
  vacation.dates = vacation.dates.filter(d => d.id !== id);
  return saveVacationData(vacation);
}

// Add a pet
function addPet(pet) {
  const vacation = getVacationData();
  vacation.pets.push({
    id: Date.now().toString(),
    name: pet.name,
    type: pet.type || "",
    breed: pet.breed || "",
    age: pet.age || "",
    feedingSchedule: pet.feedingSchedule || "",
    medications: pet.medications || "",
    vetContact: pet.vetContact || "",
    specialInstructions: pet.specialInstructions || ""
  });
  return saveVacationData(vacation);
}

// Update a pet
function updatePet(id, pet) {
  const vacation = getVacationData();
  const index = vacation.pets.findIndex(p => p.id === id);
  if (index !== -1) {
    vacation.pets[index] = { ...vacation.pets[index], ...pet, id };
    return saveVacationData(vacation);
  }
  return { success: false, error: 'Pet not found' };
}

// Delete a pet
function deletePet(id) {
  const vacation = getVacationData();
  vacation.pets = vacation.pets.filter(p => p.id !== id);
  return saveVacationData(vacation);
}

// Add a document
function addDocument(document) {
  const documentation = getDocumentationData();
  documentation.documents.push({
    id: Date.now().toString(),
    title: document.title,
    description: document.description || "",
    type: document.type || "document",
    url: document.url || "",
    uploadDate: new Date().toISOString()
  });
  return saveDocumentationData(documentation);
}

// Update a document
function updateDocument(id, document) {
  const documentation = getDocumentationData();
  const index = documentation.documents.findIndex(d => d.id === id);
  if (index !== -1) {
    documentation.documents[index] = { ...documentation.documents[index], ...document, id };
    return saveDocumentationData(documentation);
  }
  return { success: false, error: 'Document not found' };
}

// Delete a document
function deleteDocument(id) {
  const documentation = getDocumentationData();
  documentation.documents = documentation.documents.filter(d => d.id !== id);
  return saveDocumentationData(documentation);
}

// Add an instruction
function addInstruction(instruction) {
  const documentation = getDocumentationData();
  documentation.instructions.push({
    id: Date.now().toString(),
    title: instruction.title,
    content: instruction.content || "",
    category: instruction.category || "",
    createdDate: new Date().toISOString()
  });
  return saveDocumentationData(documentation);
}

// Update an instruction
function updateInstruction(id, instruction) {
  const documentation = getDocumentationData();
  const index = documentation.instructions.findIndex(i => i.id === id);
  if (index !== -1) {
    documentation.instructions[index] = { ...documentation.instructions[index], ...instruction, id };
    return saveDocumentationData(documentation);
  }
  return { success: false, error: 'Instruction not found' };
}

// Delete an instruction
function deleteInstruction(id) {
  const documentation = getDocumentationData();
  documentation.instructions = documentation.instructions.filter(i => i.id !== id);
  return saveDocumentationData(documentation);
}

// Get media center data
function getMediaCenterData() {
  const data = loadHouseData();
  return data.mediaCenter || getDefaultHouseData().mediaCenter;
}

// Save media center data
function saveMediaCenterData(mediaCenterData) {
  const data = loadHouseData();
  data.mediaCenter = mediaCenterData;
  return saveHouseData(data);
}

function normalizeOptionalCarsValue(value) {
  if (value === undefined || value === null || value === '') {
    return "";
  }
  return String(value).trim();
}

function normalizeRequiredCarsValue(value, fieldName) {
  const normalized = normalizeOptionalCarsValue(value);
  if (!normalized) {
    return { error: `${fieldName} is required` };
  }
  return { value: normalized };
}

function normalizeOilChangeIntervalMiles(value) {
  if (value === undefined || value === null || value === '') {
    return { value: 5000 };
  }

  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return { error: 'Oil change interval miles must be a positive number' };
  }

  return { value: Math.round(numeric) };
}

function normalizeOdometerReadingDate(value) {
  const date = normalizeRequiredCarsValue(value, 'Date');
  if (date.error) {
    return date;
  }

  const parsed = new Date(date.value);
  if (Number.isNaN(parsed.getTime())) {
    return { error: 'Date must be a valid date' };
  }

  return { value: parsed.toISOString() };
}

function normalizeOdometerReadingMileage(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return { error: 'Mileage must be a positive number' };
  }

  return { value: Math.round(numeric) };
}

function normalizeInsuranceDate(value, fieldName) {
  const normalized = normalizeRequiredCarsValue(value, fieldName);
  if (normalized.error) {
    return normalized;
  }

  const parsed = new Date(normalized.value);
  const datePart = normalized.value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== datePart) {
    return { error: `${fieldName} must be a valid date` };
  }

  return { value: parsed.toISOString() };
}

function normalizeOptionalInsuranceNumber(value, fieldName, options = {}) {
  const { allowZero = true, round = null } = options;
  if (value === undefined || value === null || value === '') {
    return { value: null };
  }

  const numeric = Number(value);
  if (!Number.isFinite(numeric) || (!allowZero && numeric <= 0) || (allowZero && numeric < 0)) {
    return { error: `${fieldName} must be a ${allowZero ? 'non-negative' : 'positive'} number` };
  }

  if (round === 'int') {
    return { value: Math.round(numeric) };
  }
  if (round === 'cents') {
    return { value: Math.round(numeric * 100) / 100 };
  }

  return { value: numeric };
}

function calculateInsuranceTermMonths(startIso, endIso) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return null;
  }

  end.setUTCDate(end.getUTCDate() + 1);
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12
    + (end.getUTCMonth() - start.getUTCMonth());

  if (end.getUTCDate() < start.getUTCDate()) {
    months -= 1;
  }

  return Math.max(0, months);
}

function normalizeCarsDate(value, fieldName, optional = false) {
  const date = normalizeOptionalCarsValue(value);
  if (!date && optional) return { value: '' };
  if (!date) return { error: `${fieldName} is required` };
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || date.startsWith('0000-')) {
    return { error: `${fieldName} must be a valid date (YYYY-MM-DD)` };
  }
  return { value: date };
}

function normalizeSmogSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return { error: 'Smog settings must be valid' };
  }
  const mode = settings.mode || 'unknown';
  if (!['unknown', 'not-applicable', 'date', 'interval'].includes(mode)) {
    return { error: 'Smog due mode must be valid' };
  }
  if (mode === 'date') {
    const date = normalizeCarsDate(settings.dueDate, 'Smog due date');
    if (date.error) return date;
    return { value: { mode, dueDate: date.value } };
  }
  if (mode === 'interval') {
    const months = Number(settings.intervalMonths);
    if (!Number.isInteger(months) || months < 1 || months > 1200) {
      return { error: 'Smog interval must be a whole number between 1 and 1200 months' };
    }
    return { value: { mode, intervalMonths: months } };
  }
  return { value: { mode } };
}

function saveCarComplianceRecord(carId, type, recordId, record) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) return { success: false, error: 'Car not found' };
  const records = car[type];
  const index = recordId ? records.findIndex(item => item.id === recordId) : -1;
  if (recordId && index === -1) return { success: false, error: 'Record not found' };
  const updated = { ...(index === -1 ? {} : records[index]), ...record };
  const date = normalizeCarsDate(updated.date, type === 'smogTests' ? 'Test date' : 'Renewal date');
  if (date.error) return { success: false, error: date.error };
  updated.date = date.value;
  updated.notes = normalizeOptionalCarsValue(updated.notes);
  if (type === 'smogTests') {
    const result = normalizeRequiredCarsValue(updated.result, 'Result');
    if (result.error) return { success: false, error: result.error };
    updated.result = result.value;
  } else {
    const dueStatus = updated.dueStatus || 'unknown';
    if (!['date', 'unknown', 'not-applicable'].includes(dueStatus)) {
      return { success: false, error: 'Registration due status must be valid' };
    }
    const dueDate = normalizeCarsDate(updated.dueDate, 'Registration due date', dueStatus !== 'date');
    if (dueDate.error) return { success: false, error: dueDate.error };
    if (dueStatus === 'date' && dueDate.value < date.value) {
      return { success: false, error: 'Registration due date must be on or after renewal date' };
    }
    updated.dueStatus = dueStatus;
    updated.dueDate = dueStatus === 'date' ? dueDate.value : '';
  }
  updated.id = recordId || generateId();
  if (index === -1) records.push(updated);
  else records[index] = updated;
  return saveCarsData(cars);
}

function deleteCarComplianceRecord(carId, type, recordId) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) return { success: false, error: 'Car not found' };
  const index = car[type].findIndex(item => item.id === recordId);
  if (index === -1) return { success: false, error: 'Record not found' };
  car[type].splice(index, 1);
  return saveCarsData(cars);
}

// Get cars data
function getCarsData() {
  const data = loadHouseData();
  const cars = data.cars || getDefaultHouseData().cars;
  if (!Array.isArray(cars.vehicles)) {
    cars.vehicles = [];
    return cars;
  }

  cars.vehicles = cars.vehicles.map(vehicle => ({
    ...vehicle,
    maintenance: Array.isArray(vehicle.maintenance) ? vehicle.maintenance : [],
    odometerReadings: Array.isArray(vehicle.odometerReadings) ? vehicle.odometerReadings : [],
    insurance: Array.isArray(vehicle.insurance) ? vehicle.insurance : [],
    smogTests: Array.isArray(vehicle.smogTests) ? vehicle.smogTests : [],
    registrations: Array.isArray(vehicle.registrations) ? vehicle.registrations : [],
    oilChangeIntervalMiles: Number(vehicle.oilChangeIntervalMiles) > 0
      ? Math.round(Number(vehicle.oilChangeIntervalMiles))
      : 5000
  }));

  return cars;
}

// Save cars data
function saveCarsData(carsData) {
  const data = loadHouseData();
  data.cars = carsData;
  return saveHouseData(data);
}

// Add a car
function addCar(car) {
  const make = normalizeRequiredCarsValue(car.make, 'Make');
  const model = normalizeRequiredCarsValue(car.model, 'Model');
  const year = normalizeRequiredCarsValue(car.year, 'Year');
  const interval = normalizeOilChangeIntervalMiles(car.oilChangeIntervalMiles);
  if (make.error || model.error || year.error || interval.error) {
    return { success: false, error: make.error || model.error || year.error || interval.error };
  }

  const cars = getCarsData();
  cars.vehicles.push({
    id: generateId(),
    make: make.value,
    model: model.value,
    year: year.value,
    odometer: normalizeOptionalCarsValue(car.odometer),
    maintenance: Array.isArray(car.maintenance) ? car.maintenance : [],
    odometerReadings: Array.isArray(car.odometerReadings) ? car.odometerReadings : [],
    insurance: Array.isArray(car.insurance) ? car.insurance : [],
    smogTests: [],
    registrations: [],
    oilChangeIntervalMiles: interval.value
  });
  return saveCarsData(cars);
}

// Update a car
function updateCar(id, car) {
  const cars = getCarsData();
  const index = cars.vehicles.findIndex(vehicle => vehicle.id === id);
  if (index !== -1) {
    const updatedCar = { ...cars.vehicles[index], ...car, id };
    if ('make' in car) {
      const make = normalizeRequiredCarsValue(car.make, 'Make');
      if (make.error) {
        return { success: false, error: make.error };
      }
      updatedCar.make = make.value;
    }
    if ('model' in car) {
      const model = normalizeRequiredCarsValue(car.model, 'Model');
      if (model.error) {
        return { success: false, error: model.error };
      }
      updatedCar.model = model.value;
    }
    if ('year' in car) {
      const year = normalizeRequiredCarsValue(car.year, 'Year');
      if (year.error) {
        return { success: false, error: year.error };
      }
      updatedCar.year = year.value;
    }
    if ('odometer' in car) {
      updatedCar.odometer = normalizeOptionalCarsValue(car.odometer);
    }
    if ('oilChangeIntervalMiles' in car) {
      const interval = normalizeOilChangeIntervalMiles(car.oilChangeIntervalMiles);
      if (interval.error) {
        return { success: false, error: interval.error };
      }
      updatedCar.oilChangeIntervalMiles = interval.value;
    }
    if ('smogSettings' in car) {
      const settings = normalizeSmogSettings(car.smogSettings);
      if (settings.error) return { success: false, error: settings.error };
      updatedCar.smogSettings = settings.value;
    }
    cars.vehicles[index] = updatedCar;
    if (!Array.isArray(cars.vehicles[index].maintenance)) {
      cars.vehicles[index].maintenance = [];
    }
    if (!Array.isArray(cars.vehicles[index].odometerReadings)) {
      cars.vehicles[index].odometerReadings = [];
    }
    if (!Array.isArray(cars.vehicles[index].insurance)) {
      cars.vehicles[index].insurance = [];
    }
    if (!cars.vehicles[index].oilChangeIntervalMiles || Number(cars.vehicles[index].oilChangeIntervalMiles) <= 0) {
      cars.vehicles[index].oilChangeIntervalMiles = 5000;
    }
    return saveCarsData(cars);
  }
  return { success: false, error: 'Car not found' };
}

// Delete a car
function deleteCar(id) {
  const cars = getCarsData();
  cars.vehicles = cars.vehicles.filter(vehicle => vehicle.id !== id);
  return saveCarsData(cars);
}

// Add a maintenance record
function addMaintenanceRecord(carId, record) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  const date = normalizeRequiredCarsValue(record.date, 'Date');
  const description = normalizeRequiredCarsValue(record.description, 'Description');
  if (date.error || description.error) {
    return { success: false, error: date.error || description.error };
  }

  if (!Array.isArray(car.maintenance)) {
    car.maintenance = [];
  }

  car.maintenance.push({
    id: generateId(),
    date: date.value,
    description: description.value,
    mileage: normalizeOptionalCarsValue(record.mileage),
    notes: normalizeOptionalCarsValue(record.notes)
  });

  return saveCarsData(cars);
}

// Update a maintenance record
function updateMaintenanceRecord(carId, recordId, record) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  if (!Array.isArray(car.maintenance)) {
    car.maintenance = [];
  }

  const index = car.maintenance.findIndex(item => item.id === recordId);
  if (index !== -1) {
    const updatedRecord = { ...car.maintenance[index], ...record, id: recordId };
    if ('date' in record) {
      const date = normalizeRequiredCarsValue(record.date, 'Date');
      if (date.error) {
        return { success: false, error: date.error };
      }
      updatedRecord.date = date.value;
    }
    if ('description' in record) {
      const description = normalizeRequiredCarsValue(record.description, 'Description');
      if (description.error) {
        return { success: false, error: description.error };
      }
      updatedRecord.description = description.value;
    }
    if ('mileage' in record) {
      updatedRecord.mileage = normalizeOptionalCarsValue(record.mileage);
    }
    if ('notes' in record) {
      updatedRecord.notes = normalizeOptionalCarsValue(record.notes);
    }
    car.maintenance[index] = updatedRecord;
    return saveCarsData(cars);
  }

  return { success: false, error: 'Maintenance record not found' };
}

// Delete a maintenance record
function deleteMaintenanceRecord(carId, recordId) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  if (!Array.isArray(car.maintenance)) {
    car.maintenance = [];
  }

  car.maintenance = car.maintenance.filter(item => item.id !== recordId);
  return saveCarsData(cars);
}

// Add an odometer reading
function addOdometerReading(carId, reading) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  const date = normalizeOdometerReadingDate(reading.date);
  const mileage = normalizeOdometerReadingMileage(reading.mileage);
  if (date.error || mileage.error) {
    return { success: false, error: date.error || mileage.error };
  }

  if (!Array.isArray(car.odometerReadings)) {
    car.odometerReadings = [];
  }

  car.odometerReadings.push({
    id: generateId(),
    date: date.value,
    mileage: mileage.value,
    notes: normalizeOptionalCarsValue(reading.notes),
    recordedAt: new Date().toISOString()
  });

  return saveCarsData(cars);
}

// Update an odometer reading
function updateOdometerReading(carId, readingId, reading) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  if (!Array.isArray(car.odometerReadings)) {
    car.odometerReadings = [];
  }

  const index = car.odometerReadings.findIndex(item => item.id === readingId);
  if (index === -1) {
    return { success: false, error: 'Odometer reading not found' };
  }

  const updatedReading = { ...car.odometerReadings[index], id: readingId };
  if ('date' in reading) {
    const date = normalizeOdometerReadingDate(reading.date);
    if (date.error) {
      return { success: false, error: date.error };
    }
    updatedReading.date = date.value;
  }
  if ('mileage' in reading) {
    const mileage = normalizeOdometerReadingMileage(reading.mileage);
    if (mileage.error) {
      return { success: false, error: mileage.error };
    }
    updatedReading.mileage = mileage.value;
  }
  if ('notes' in reading) {
    updatedReading.notes = normalizeOptionalCarsValue(reading.notes);
  }
  if (!updatedReading.recordedAt) {
    updatedReading.recordedAt = new Date().toISOString();
  }

  car.odometerReadings[index] = updatedReading;
  return saveCarsData(cars);
}

// Delete an odometer reading
function deleteOdometerReading(carId, readingId) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  if (!Array.isArray(car.odometerReadings)) {
    car.odometerReadings = [];
  }

  car.odometerReadings = car.odometerReadings.filter(item => item.id !== readingId);
  return saveCarsData(cars);
}

function insuranceCoverage(cars, carId, value, allowedMissingIds = []) {
  const ids = value === undefined ? [carId] : value;
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
      ids.some(id => typeof id !== 'string' ||
        (!cars.vehicles.some(car => car.id === id) && !allowedMissingIds.includes(id)))) {
    return { error: 'Coverage must include one or more distinct existing cars' };
  }
  return { value: ids };
}

function storeInsurancePeriod(cars, period, oldCoverage = []) {
  const oldIds = new Set(oldCoverage);
  const newIds = new Set(period.coveredVehicleIds);
  for (const car of cars.vehicles) {
    if (oldIds.has(car.id)) car.insurance = car.insurance.filter(item => item.id !== period.id);
    if (newIds.has(car.id)) car.insurance.push({ ...period });
  }
}

// Add an insurance policy
function addInsurancePolicy(carId, policy) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  const provider = normalizeRequiredCarsValue(policy.provider, 'Provider');
  const startDate = normalizeInsuranceDate(policy.startDate, 'Start date');
  const endDate = normalizeInsuranceDate(policy.endDate, 'End date');
  const monthlyPremium = normalizeOptionalInsuranceNumber(policy.monthlyPremium, 'Monthly premium', { allowZero: true, round: 'cents' });
  const termMonths = normalizeOptionalInsuranceNumber(policy.termMonths, 'Term months', { allowZero: false });
  const annualMileageAllowance = normalizeOptionalInsuranceNumber(policy.annualMileageAllowance, 'Annual mileage allowance', { allowZero: false, round: 'int' });
  const coverage = insuranceCoverage(cars, carId, policy.coveredVehicleIds);

  if (provider.error || startDate.error || endDate.error || monthlyPremium.error || termMonths.error || annualMileageAllowance.error || coverage.error) {
    return {
      success: false,
      error: provider.error || startDate.error || endDate.error || monthlyPremium.error || termMonths.error || annualMileageAllowance.error || coverage.error
    };
  }
  if (termMonths.value !== null && !Number.isInteger(termMonths.value)) {
    return { success: false, error: 'Term months must be a positive whole number' };
  }

  if (new Date(endDate.value).getTime() < new Date(startDate.value).getTime()) {
    return { success: false, error: 'End date must be on or after start date' };
  }
  if (annualMileageAllowance.value === null) {
    return { success: false, error: 'Annual mileage allowance is required' };
  }
  if (annualMileageAllowance.value <= 0) {
    return { success: false, error: 'Annual mileage allowance must be a positive number' };
  }

  let source;
  let updatePreviousEnd;
  if (policy.sourcePeriodId) {
    source = car.insurance.find(item => item.id === policy.sourcePeriodId);
    if (!source) return { success: false, error: 'Insurance policy not found' };
    if (!['renewal', 'update'].includes(policy.changeType)) return { success: false, error: 'Policy change type must be renewal or update' };
    const sourceStart = new Date(source.startDate).getTime();
    const sourceEnd = new Date(source.endDate).getTime();
    if (!Number.isFinite(sourceStart) || !Number.isFinite(sourceEnd)) return { success: false, error: 'Existing period dates must be corrected first' };
    const successors = [...new Map(cars.vehicles.flatMap(vehicle => vehicle.insurance)
      .filter(item => item.previousPeriodId === source.id)
      .map(item => [item.id, item])).values()];
    const canSplitBeforeRenewal = policy.changeType === 'update' &&
      successors.length === 1 && successors[0].changeType === 'renewal';
    if (successors.length && !canSplitBeforeRenewal) {
      return { success: false, error: 'Changes must be made from the latest linked period' };
    }
    if (policy.changeType === 'renewal' && (termMonths.value === null || new Date(startDate.value).getTime() <= sourceEnd)) {
      return { success: false, error: 'Renewal must have a positive term and start after the previous period' };
    }
    if (policy.changeType === 'update') {
      updatePreviousEnd = new Date(startDate.value);
      updatePreviousEnd.setUTCDate(updatePreviousEnd.getUTCDate() - 1);
      if (new Date(startDate.value).getTime() <= sourceStart ||
          new Date(startDate.value).getTime() > sourceEnd ||
          updatePreviousEnd.getTime() < sourceStart ||
          endDate.value.slice(0, 10) !== new Date(sourceEnd).toISOString().slice(0, 10)) {
        return { success: false, error: 'Update must start within the existing period and retain its end date' };
      }
      endDate.value = new Date(sourceEnd).toISOString();
    }
  } else if (policy.changeType || policy.sourcePeriodId) {
    return { success: false, error: 'Insurance policy not found' };
  }

  const period = {
    id: generateId(),
    provider: provider.value,
    policyNumber: normalizeOptionalCarsValue(policy.policyNumber),
    startDate: startDate.value,
    endDate: endDate.value,
    monthlyPremium: monthlyPremium.value,
    termMonths: termMonths.value ?? (calculateInsuranceTermMonths(startDate.value, endDate.value) || null),
    annualMileageAllowance: annualMileageAllowance.value,
    notes: normalizeOptionalCarsValue(policy.notes),
    coveredVehicleIds: coverage.value,
    policyGroupId: source ? (source.policyGroupId || source.id) : undefined,
    previousPeriodId: source?.id,
    changeType: source ? policy.changeType : 'original',
    createdAt: new Date().toISOString()
  };

  if (source && policy.changeType === 'update') {
    const oldCoverage = source.coveredVehicleIds || [carId];
    const previousEndIso = updatePreviousEnd.toISOString();
    storeInsurancePeriod(cars, {
      ...source, endDate: previousEndIso,
      termMonths: calculateInsuranceTermMonths(source.startDate, previousEndIso) || null,
      coveredVehicleIds: oldCoverage
    }, oldCoverage);
    for (const vehicle of cars.vehicles) {
      for (const successor of vehicle.insurance) {
        if (successor.previousPeriodId === source.id) successor.previousPeriodId = period.id;
      }
    }
  }
  storeInsurancePeriod(cars, period);

  return saveCarsData(cars);
}

// Update an insurance policy
function updateInsurancePolicy(carId, policyId, policy) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  if (!Array.isArray(car.insurance)) {
    car.insurance = [];
  }

  const index = car.insurance.findIndex(item => item.id === policyId);
  if (index === -1) {
    return { success: false, error: 'Insurance policy not found' };
  }

  const updatedPolicy = { ...car.insurance[index], id: policyId };
  if ('provider' in policy) {
    const provider = normalizeRequiredCarsValue(policy.provider, 'Provider');
    if (provider.error) {
      return { success: false, error: provider.error };
    }
    updatedPolicy.provider = provider.value;
  }
  if ('policyNumber' in policy) {
    updatedPolicy.policyNumber = normalizeOptionalCarsValue(policy.policyNumber);
  }
  if ('startDate' in policy) {
    const startDate = normalizeInsuranceDate(policy.startDate, 'Start date');
    if (startDate.error) {
      return { success: false, error: startDate.error };
    }
    updatedPolicy.startDate = startDate.value;
  }
  if ('endDate' in policy) {
    const endDate = normalizeInsuranceDate(policy.endDate, 'End date');
    if (endDate.error) {
      return { success: false, error: endDate.error };
    }
    updatedPolicy.endDate = endDate.value.slice(0, 10) === String(updatedPolicy.endDate || '').slice(0, 10)
      ? updatedPolicy.endDate
      : endDate.value;
  }
  if ('monthlyPremium' in policy) {
    const monthlyPremium = normalizeOptionalInsuranceNumber(policy.monthlyPremium, 'Monthly premium', { allowZero: true, round: 'cents' });
    if (monthlyPremium.error) {
      return { success: false, error: monthlyPremium.error };
    }
    updatedPolicy.monthlyPremium = monthlyPremium.value;
  }
  if ('termMonths' in policy) {
    const termMonths = normalizeOptionalInsuranceNumber(policy.termMonths, 'Term months', { allowZero: false });
    if (termMonths.error) {
      return { success: false, error: termMonths.error };
    }
    if (termMonths.value !== null && !Number.isInteger(termMonths.value)) {
      return { success: false, error: 'Term months must be a positive whole number' };
    }
    updatedPolicy.termMonths = termMonths.value;
  }
  if ('annualMileageAllowance' in policy) {
    const annualMileageAllowance = normalizeOptionalInsuranceNumber(policy.annualMileageAllowance, 'Annual mileage allowance', { allowZero: false, round: 'int' });
    if (annualMileageAllowance.error) {
      return { success: false, error: annualMileageAllowance.error };
    }
    updatedPolicy.annualMileageAllowance = annualMileageAllowance.value;
  }
  if ('notes' in policy) {
    updatedPolicy.notes = normalizeOptionalCarsValue(policy.notes);
  }

  if (!updatedPolicy.provider) {
    return { success: false, error: 'Provider is required' };
  }
  if (!updatedPolicy.startDate) {
    return { success: false, error: 'Start date is required' };
  }
  if (!updatedPolicy.endDate) {
    return { success: false, error: 'End date is required' };
  }
  if (new Date(updatedPolicy.endDate).getTime() < new Date(updatedPolicy.startDate).getTime()) {
    return { success: false, error: 'End date must be on or after start date' };
  }
  const allPeriods = [...new Map(cars.vehicles.flatMap(vehicle => vehicle.insurance)
    .map(item => [item.id, item])).values()];
  const previous = updatedPolicy.previousPeriodId && allPeriods.find(item => item.id === updatedPolicy.previousPeriodId);
  const next = allPeriods.find(item => item.previousPeriodId === policyId);
  const day = 24 * 60 * 60 * 1000;
  const originalPolicy = car.insurance[index];
  const changedEndDate = updatedPolicy.endDate.slice(0, 10) !== String(originalPolicy.endDate || '').slice(0, 10);
  const adjustedPrevious = previous && updatedPolicy.changeType === 'update' &&
      updatedPolicy.startDate.slice(0, 10) !== String(originalPolicy.startDate || '').slice(0, 10)
    ? {
        ...previous,
        endDate: new Date(new Date(updatedPolicy.startDate).getTime() - day).toISOString(),
        termMonths: calculateInsuranceTermMonths(previous.startDate,
          new Date(new Date(updatedPolicy.startDate).getTime() - day).toISOString()) || null
      }
    : previous;
  const adjustedNext = next && next.changeType === 'update' && changedEndDate
    ? {
        ...next,
        startDate: new Date(new Date(updatedPolicy.endDate).getTime() + day).toISOString(),
        termMonths: calculateInsuranceTermMonths(
          new Date(new Date(updatedPolicy.endDate).getTime() + day).toISOString(), next.endDate) || null
      }
    : next;
  const start = new Date(updatedPolicy.startDate).getTime();
  const end = new Date(updatedPolicy.endDate).getTime();
  if ((adjustedPrevious && (new Date(adjustedPrevious.endDate).getTime() <
      new Date(adjustedPrevious.startDate).getTime() ||
      start <= new Date(adjustedPrevious.endDate).getTime() ||
      (updatedPolicy.changeType === 'update' && start !== new Date(adjustedPrevious.endDate).getTime() + day))) ||
      (adjustedNext && (new Date(adjustedNext.endDate).getTime() <
      new Date(adjustedNext.startDate).getTime() ||
      end >= new Date(adjustedNext.startDate).getTime() ||
      (adjustedNext.changeType === 'update' && end + day !== new Date(adjustedNext.startDate).getTime())))) {
    return { success: false, error: 'Dates must not overlap linked periods and updates must remain contiguous' };
  }
  if (changedEndDate) {
    updatedPolicy.termMonths = calculateInsuranceTermMonths(updatedPolicy.startDate, updatedPolicy.endDate) || null;
  }
  const annualMileageValue = Number(updatedPolicy.annualMileageAllowance);
  if (!Number.isFinite(annualMileageValue) || annualMileageValue <= 0) {
    return { success: false, error: 'Annual mileage allowance is required' };
  }
  updatedPolicy.annualMileageAllowance = Math.round(annualMileageValue);

  const hasManualTermMonths = updatedPolicy.termMonths !== null
    && updatedPolicy.termMonths !== undefined
    && updatedPolicy.termMonths !== '';
  if (!hasManualTermMonths) {
    updatedPolicy.termMonths = calculateInsuranceTermMonths(updatedPolicy.startDate, updatedPolicy.endDate) || null;
  } else {
    updatedPolicy.termMonths = Math.round(Number(updatedPolicy.termMonths));
  }
  if (!updatedPolicy.createdAt) {
    updatedPolicy.createdAt = new Date().toISOString();
  }

  const oldCoverage = updatedPolicy.coveredVehicleIds || [carId];
  const coverage = insuranceCoverage(cars, carId,
    policy.coveredVehicleIds === undefined ? oldCoverage : policy.coveredVehicleIds, oldCoverage);
  if (coverage.error) return { success: false, error: coverage.error };
  updatedPolicy.coveredVehicleIds = coverage.value;
  storeInsurancePeriod(cars, updatedPolicy, oldCoverage);
  if (adjustedPrevious && adjustedPrevious !== previous) {
    storeInsurancePeriod(cars, adjustedPrevious, previous.coveredVehicleIds || [carId]);
  }
  if (adjustedNext && adjustedNext !== next) {
    storeInsurancePeriod(cars, adjustedNext, next.coveredVehicleIds || [carId]);
  }
  return saveCarsData(cars);
}

// Delete an insurance policy
function deleteInsurancePolicy(carId, policyId) {
  const cars = getCarsData();
  const car = cars.vehicles.find(vehicle => vehicle.id === carId);
  if (!car) {
    return { success: false, error: 'Car not found' };
  }

  if (!Array.isArray(car.insurance)) {
    car.insurance = [];
  }

  const period = car.insurance.find(item => item.id === policyId);
  if (period && cars.vehicles.some(vehicle => vehicle.insurance.some(item => item.previousPeriodId === policyId))) {
    return { success: false, error: 'Delete later linked periods first' };
  }
  if (period) {
    for (const vehicle of cars.vehicles) {
      if ((period.coveredVehicleIds || [carId]).includes(vehicle.id)) {
        vehicle.insurance = vehicle.insurance.filter(item => item.id !== policyId);
      }
    }
  }
  return saveCarsData(cars);
}

// Add a device
function addDevice(device) {
  const mediaCenter = getMediaCenterData();
  mediaCenter.devices.push({
    id: Date.now().toString(),
    name: device.name,
    type: device.type || "other",
    description: device.description || "",
    x: device.x || 100,
    y: device.y || 100,
    color: device.color || "#667eea",
    icon: device.icon || "",
    customIcon: device.customIcon || "",
    createdDate: new Date().toISOString()
  });
  return saveMediaCenterData(mediaCenter);
}

// Update a device
function updateDevice(id, device) {
  const mediaCenter = getMediaCenterData();
  const index = mediaCenter.devices.findIndex(d => d.id === id);
  if (index !== -1) {
    mediaCenter.devices[index] = { ...mediaCenter.devices[index], ...device, id };
    return saveMediaCenterData(mediaCenter);
  }
  return { success: false, error: 'Device not found' };
}

// Delete a device
function deleteDevice(id) {
  const mediaCenter = getMediaCenterData();
  // Remove device
  mediaCenter.devices = mediaCenter.devices.filter(d => d.id !== id);
  // Remove connections that reference this device
  mediaCenter.connections = mediaCenter.connections.filter(c => 
    c.sourceDeviceId !== id && c.targetDeviceId !== id
  );
  return saveMediaCenterData(mediaCenter);
}

// Add a connection
function addConnection(connection) {
  const mediaCenter = getMediaCenterData();
  mediaCenter.connections.push({
    id: Date.now().toString(),
    sourceDeviceId: connection.sourceDeviceId,
    targetDeviceId: connection.targetDeviceId,
    sourcePort: connection.sourcePort || "",
    targetPort: connection.targetPort || "",
    connectionType: connection.connectionType || "HDMI",
    description: connection.description || "",
    createdDate: new Date().toISOString()
  });
  return saveMediaCenterData(mediaCenter);
}

// Update a connection
function updateConnection(id, connection) {
  const mediaCenter = getMediaCenterData();
  const index = mediaCenter.connections.findIndex(c => c.id === id);
  if (index !== -1) {
    mediaCenter.connections[index] = { ...mediaCenter.connections[index], ...connection, id };
    return saveMediaCenterData(mediaCenter);
  }
  return { success: false, error: 'Connection not found' };
}

// Delete a connection
function deleteConnection(id) {
  const mediaCenter = getMediaCenterData();
  mediaCenter.connections = mediaCenter.connections.filter(c => c.id !== id);
  return saveMediaCenterData(mediaCenter);
}


// ── Bills ─────────────────────────────────────────────────────────────────────

function getDefaultBillExtraction() {
  return {
    rawTextPreview: '',
    statementDate: '',
    period: {
      startDate: '',
      endDate: ''
    },
    electric: {
      present: false,
      usageKwh: null,
      rateSchedule: '',
      totalCost: null,
      costBreakdown: [],
      nemCredits: [],
      rawLines: []
    },
    water: {
      present: false,
      usageHcf: null,
      totalCost: null,
      tierUsage: [],
      costBreakdown: [],
      rawLines: []
    },
    sanitation: {
      present: false,
      usageBasis: '',
      totalCost: null,
      costBreakdown: [],
      solidWaste: [],
      rawLines: []
    },
    extractionMeta: {
      method: 'pdf-parse',
      ocrFallbackUsed: false,
      ocrFallbackAvailable: false,
      textQualityUsable: false,
      warnings: []
    }
  };
}

function normalizeBillDate(value) {
  const text = String(value || '').trim();
  if (!text) {
    return '';
  }

  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return text;
  }

  const usMatch = text.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (usMatch) {
    const month = usMatch[1].padStart(2, '0');
    const day = usMatch[2].padStart(2, '0');
    const year = usMatch[3].length === 2 ? `20${usMatch[3]}` : usMatch[3];
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toISOString().split('T')[0];
}

function normalizeBillFileMetadata(file) {
  if (!file) {
    return null;
  }
  return {
    filename: String(file.filename || '').trim(),
    originalName: String(file.originalName || file.originalname || '').trim(),
    size: Number(file.size) || 0,
    mimeType: String(file.mimeType || file.mimetype || '').trim()
  };
}

function normalizeBillRecord(bill) {
  const defaultExtraction = getDefaultBillExtraction();
  const extraction = {
    ...defaultExtraction,
    ...(bill.extractedData || {})
  };

  extraction.period = {
    ...defaultExtraction.period,
    ...(bill.extractedData?.period || {})
  };
  extraction.electric = {
    ...defaultExtraction.electric,
    ...(bill.extractedData?.electric || {})
  };
  extraction.water = {
    ...defaultExtraction.water,
    ...(bill.extractedData?.water || {})
  };
  extraction.sanitation = {
    ...defaultExtraction.sanitation,
    ...(bill.extractedData?.sanitation || {})
  };
  extraction.extractionMeta = {
    ...defaultExtraction.extractionMeta,
    ...(bill.extractedData?.extractionMeta || {})
  };
  extraction.extractionMeta.warnings = Array.isArray(extraction.extractionMeta.warnings) ? extraction.extractionMeta.warnings : [];

  extraction.electric.costBreakdown = Array.isArray(extraction.electric.costBreakdown) ? extraction.electric.costBreakdown : [];
  extraction.electric.nemCredits = Array.isArray(extraction.electric.nemCredits) ? extraction.electric.nemCredits : [];
  extraction.electric.rawLines = Array.isArray(extraction.electric.rawLines) ? extraction.electric.rawLines : [];
  extraction.water.tierUsage = Array.isArray(extraction.water.tierUsage) ? extraction.water.tierUsage : [];
  extraction.water.costBreakdown = Array.isArray(extraction.water.costBreakdown) ? extraction.water.costBreakdown : [];
  extraction.water.rawLines = Array.isArray(extraction.water.rawLines) ? extraction.water.rawLines : [];
  extraction.sanitation.costBreakdown = Array.isArray(extraction.sanitation.costBreakdown) ? extraction.sanitation.costBreakdown : [];
  extraction.sanitation.solidWaste = Array.isArray(extraction.sanitation.solidWaste) ? extraction.sanitation.solidWaste : [];
  extraction.sanitation.rawLines = Array.isArray(extraction.sanitation.rawLines) ? extraction.sanitation.rawLines : [];

  return {
    id: String(bill.id || generateId()),
    uploadedAt: bill.uploadedAt || new Date().toISOString(),
    billDate: normalizeBillDate(bill.billDate),
    periodStartDate: normalizeBillDate(bill.periodStartDate || extraction.period.startDate),
    periodEndDate: normalizeBillDate(bill.periodEndDate || extraction.period.endDate),
    notes: String(bill.notes || '').trim(),
    billFile: normalizeBillFileMetadata(bill.billFile),
    attachments: Array.isArray(bill.attachments) ? bill.attachments.map(normalizeBillFileMetadata).filter(Boolean) : [],
    extractedData: extraction
  };
}

function getBillSortValue(bill) {
  return bill.periodEndDate || bill.billDate || bill.periodStartDate || bill.uploadedAt || '';
}

function getBillsData() {
  const data = loadHouseData();
  const bills = data.bills || getDefaultHouseData().bills;
  if (!Array.isArray(bills.bills)) {
    bills.bills = [];
    return bills;
  }

  bills.bills = bills.bills
    .map(normalizeBillRecord)
    .sort((a, b) => String(getBillSortValue(b)).localeCompare(String(getBillSortValue(a))));
  return bills;
}

function saveBillsData(billsData) {
  const data = loadHouseData();
  data.bills = billsData;
  return saveHouseData(data);
}

function getBill(id) {
  const billsData = getBillsData();
  return billsData.bills.find(bill => bill.id === id) || null;
}

function addBill(bill) {
  const billsData = getBillsData();
  const normalized = normalizeBillRecord(bill);
  billsData.bills.push(normalized);
  const result = saveBillsData(billsData);
  return {
    ...result,
    bill: normalized
  };
}

function deleteBill(id) {
  const billsData = getBillsData();
  const existing = billsData.bills.length;
  billsData.bills = billsData.bills.filter(bill => bill.id !== id);
  if (billsData.bills.length === existing) {
    return { success: false, error: 'Bill not found' };
  }
  return saveBillsData(billsData);
}

async function parseUtilityBillFromFile(filePath) {
  const pdfBuffer = fs.readFileSync(filePath);
  const warnings = [];
  let extractedText = '';
  let ocrFallbackUsed = false;
  let ocrFallbackAvailable = false;

  // Primary extraction: pdf-parse walks the PDF page content stream and returns
  // the actual rendered text, without any PDF operators or binary garbage.
  try {
    const pdfData = await pdfParse(pdfBuffer);
    extractedText = pdfData.text || '';
    console.log(`📄 [House Bills] pdf-parse extracted ${extractedText.length} characters from: ${filePath}`);
  } catch (error) {
    warnings.push(`pdf-parse extraction failed: ${error.message}`);
    console.error('❌ [House Bills] pdf-parse error:', error.message);
  }

  const nativeUsable = isExtractedTextUsable(extractedText);

  if (!nativeUsable) {
    warnings.push('PDF text extraction produced low-quality or unreadable content; OCR fallback attempted');
    console.log('⚠️ [House Bills] Extraction low-quality, attempting OCR fallback for:', filePath);

    try {
      const ocrText = await runOcrOnPdfBuffer(pdfBuffer);
      ocrFallbackAvailable = true;
      if (ocrText && ocrText.trim().length > 0) {
        extractedText = ocrText;
        ocrFallbackUsed = true;
        console.log('✅ [House Bills] OCR fallback succeeded');
      } else {
        warnings.push('OCR fallback found no readable text in embedded images');
        console.log('⚠️ [House Bills] OCR fallback returned no text');
      }
    } catch (error) {
      warnings.push(`OCR fallback failed: ${error.message}`);
      console.error('❌ [House Bills] OCR fallback error:', error.message);
    }
  }

  const result = parseUtilityBillText(extractedText);
  result.extractionMeta = {
    method: ocrFallbackUsed ? 'ocr' : 'pdf-parse',
    ocrFallbackUsed,
    ocrFallbackAvailable,
    textQualityUsable: isExtractedTextUsable(extractedText),
    warnings
  };
  return result;
}

// Keywords used to judge whether extracted text looks like a utility bill
const BILL_QUALITY_KEYWORDS = [
  'electric', 'water', 'sewer', 'bill', 'charge', 'amount', 'due',
  'period', 'kwh', 'hcf', 'account', 'balance', 'payment', 'date'
];

// Returns true when the extracted text contains enough readable bill content
function isExtractedTextUsable(text) {
  if (!text || text.trim().length < 20) {
    return false;
  }
  const lower = text.toLowerCase();
  const keywordMatches = BILL_QUALITY_KEYWORDS.filter(kw => lower.includes(kw)).length;
  const printableRatio = (text.match(/[\x20-\x7E\n]/g) || []).length / text.length;
  // Require both a high printable character ratio AND at least one bill-relevant keyword
  return printableRatio > 0.75 && keywordMatches >= 1;
}

// Attempt OCR on JPEG/image streams embedded in a PDF buffer using tesseract.js
async function runOcrOnPdfBuffer(pdfBuffer) {
  const binary = pdfBuffer.toString('latin1');
  const ocrTexts = [];

  // Match PDF object streams that declare themselves as images
  const objRegex = /\d+\s+\d+\s+obj\s*<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  const imageStreams = [];

  while ((match = objRegex.exec(binary)) !== null) {
    const dict = match[1];
    const streamRaw = match[2];
    if (!/\/Subtype\s*\/Image/i.test(dict)) {
      continue;
    }
    const filterMatch = dict.match(/\/Filter\s*\/([\w]+)/);
    const filter = filterMatch ? filterMatch[1] : '';
    const rawStream = Buffer.from(streamRaw, 'latin1');
    if (filter === 'DCTDecode' || filter === 'JPXDecode') {
      // JPEG-compressed image stream — usable directly
      imageStreams.push(rawStream);
    } else if (filter === 'FlateDecode') {
      try {
        imageStreams.push(zlib.inflateSync(rawStream));
      } catch (_e) {
        // Ignore streams that fail to decompress
      }
    }
  }

  // Also try to detect bare JPEG signatures not in object wrappers
  if (imageStreams.length === 0) {
    let offset = 0;
    while (offset < pdfBuffer.length - 3) {
      if (pdfBuffer[offset] === 0xFF && pdfBuffer[offset + 1] === 0xD8 &&
          pdfBuffer[offset + 2] === 0xFF) {
        const end = pdfBuffer.indexOf(Buffer.from([0xFF, 0xD9]), offset + 2);
        if (end !== -1 && end - offset > 1000) {
          imageStreams.push(pdfBuffer.slice(offset, end + 2));
          offset = end + 2;
          continue;
        }
      }
      offset += 1;
    }
  }

  if (imageStreams.length === 0) {
    return '';
  }

  // Process up to 6 images per PDF: enough to cover all pages of a typical multi-page
  // utility bill while keeping OCR time and memory usage reasonable.
  for (const imgBuffer of imageStreams.slice(0, 6)) {
    try {
      console.log(`📖 [House Bills] Running OCR on embedded image (${imgBuffer.length} bytes)…`);
      let lastLoggedPct = -1;
      const { data: { text } } = await Tesseract.recognize(imgBuffer, 'eng', {
        logger: m => {
          if (m.status === 'recognizing text') {
            // Throttle progress logs to 25% milestones to avoid excessive output
            const pct = Math.round(m.progress * 100);
            const milestone = Math.floor(pct / 25) * 25;
            if (milestone > lastLoggedPct) {
              lastLoggedPct = milestone;
              console.log(`📖 [House Bills] OCR progress: ${milestone}%`);
            }
          }
        }
      });
      if (text && text.trim()) {
        ocrTexts.push(text.trim());
      }
    } catch (error) {
      console.error('⚠️ [House Bills] OCR failed for image stream:', error.message);
    }
  }

  return ocrTexts.join('\n');
}

function normalizeExtractedTextLine(line) {
  return String(line || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseUtilityBillText(text) {
  const extraction = getDefaultBillExtraction();
  const normalizedText = String(text || '').replace(/\r/g, '\n');
  const lines = Array.from(new Set(
    normalizedText
      .split('\n')
      .map(normalizeExtractedTextLine)
      .filter(line => line.length >= 3)
  ));

  extraction.rawTextPreview = lines.slice(0, 80).join('\n').slice(0, 4000);
  extraction.statementDate = extractStatementDate(normalizedText);
  extraction.period = extractBillingPeriod(normalizedText);
  extraction.electric = parseElectricCharges(lines, normalizedText);
  extraction.water = parseWaterCharges(lines, normalizedText);
  extraction.sanitation = parseSanitationCharges(lines);

  return extraction;
}

function extractStatementDate(text) {
  const patterns = [
    /(?:statement|bill)\s+date\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})/i,
    /(?:date\s+of\s+bill|issue\s+date)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})/i,
    /(?:statement|bill)\s+date\s*[:\-]?\s*([A-Za-z]+\.?\s+\d{1,2},?\s*\d{4})/i,
    /(?:date\s+of\s+bill|issue\s+date)\s*[:\-]?\s*([A-Za-z]+\.?\s+\d{1,2},?\s*\d{4})/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const normalized = normalizeBillDate(match[1]);
      if (normalized) {
        return normalized;
      }
    }
  }
  return '';
}

function extractBillingPeriod(text) {
  const patterns = [
    /(?:billing|service)\s+period(?:\s+(?:from|of))?\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})\s*(?:to|through|thru|\-)\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})/i,
    /(?:services?\s+(?:from|for))\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})\s*(?:to|through|thru|\-)\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return {
        startDate: normalizeBillDate(match[1]),
        endDate: normalizeBillDate(match[2])
      };
    }
  }

  return {
    startDate: '',
    endDate: ''
  };
}

function getRelevantLines(lines, keywords) {
  return lines.filter(line => keywords.some(keyword => keyword.test(line)));
}

function parseCurrencyAmount(value) {
  const text = String(value || '').trim();
  if (!text) {
    return null;
  }
  const negative = text.includes('(') || /^-/.test(text);
  const cleaned = text.replace(/[^0-9.]/g, '');
  if (!cleaned) {
    return null;
  }
  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric)) {
    return null;
  }
  return negative ? -numeric : numeric;
}

function extractLineAmount(line) {
  const matches = String(line || '').match(/\(?-?\$?\d[\d,]*\.\d{2}\)?/g) || [];
  if (!matches.length) {
    return null;
  }
  return parseCurrencyAmount(matches[matches.length - 1]);
}

function makeBreakdownEntry(line) {
  const amount = extractLineAmount(line);
  if (amount === null) {
    return null;
  }

  const label = normalizeExtractedTextLine(
    String(line)
      .replace(/\(?-?\$?\d[\d,]*\.\d{2}\)?/g, ' ')
      .replace(/\s+/g, ' ')
  );

  if (!label) {
    return null;
  }

  return { label, amount };
}

function extractHighestUsage(text, regex) {
  let highest = null;
  let match;
  const source = new RegExp(regex.source, regex.flags);
  while ((match = source.exec(text)) !== null) {
    const numeric = Number(String(match[1] || '').replace(/,/g, ''));
    if (Number.isFinite(numeric) && (highest === null || numeric > highest)) {
      highest = numeric;
    }
  }
  return highest;
}

function parseElectricCharges(lines, text) {
  const relevantLines = getRelevantLines(lines, [
    /\belectric\b/i,
    /\bkwh\b/i,
    /\brate schedule\b/i,
    /\bdelivery\b/i,
    /\bgeneration\b/i,
    /\bnem\b/i,
    /\bsolar\b/i,
    /\benergy charge\b/i,
    /\bbaseline\b/i,
    /\boff\-peak\b/i,
    /\bon\-peak\b/i,
    /\bcustomer charge\b/i
  ]);

  const breakdown = relevantLines
    .map(makeBreakdownEntry)
    .filter(Boolean);

  const totalLine = relevantLines.find(line => /total.*electric|electric.*total|current electric charges|electric charges/i.test(line));
  const rateMatch = text.match(/rate schedule\s*[:\-]?\s*([A-Z0-9\- ]{2,})/i);
  const nemCredits = breakdown.filter(entry => /nem|solar|credit/i.test(entry.label));
  const usageKwh = extractHighestUsage(text, /(\d+(?:,\d{3})*(?:\.\d+)?)\s*kwh\b/gi);

  return {
    present: relevantLines.length > 0 || usageKwh !== null,
    usageKwh,
    rateSchedule: rateMatch ? normalizeExtractedTextLine(rateMatch[1]) : '',
    totalCost: totalLine ? extractLineAmount(totalLine) : (breakdown.length === 1 ? breakdown[0].amount : null),
    costBreakdown: breakdown.slice(0, 20),
    nemCredits: nemCredits.slice(0, 10),
    rawLines: relevantLines.slice(0, 25)
  };
}

function parseWaterCharges(lines, text) {
  const relevantLines = getRelevantLines(lines, [
    /\bwater\b/i,
    /\bhcf\b/i,
    /\btier\b/i,
    /\bpotable\b/i,
    /\bconsumption\b/i,
    /\busage\b/i
  ]);

  const breakdown = relevantLines
    .map(makeBreakdownEntry)
    .filter(Boolean);
  const totalLine = relevantLines.find(line => /total.*water|water.*total|current water charges|water charges/i.test(line));
  const tierUsage = relevantLines
    .filter(line => /tier/i.test(line) && (/hcf/i.test(line) || /\$/.test(line)))
    .map(line => {
      const tierMatch = line.match(/(tier\s*\d+)/i);
      const usageMatch = line.match(/(\d+(?:\.\d+)?)\s*hcf/i);
      return {
        tier: tierMatch ? normalizeExtractedTextLine(tierMatch[1]) : 'Tier',
        usageHcf: usageMatch ? Number(usageMatch[1]) : null,
        amount: extractLineAmount(line),
        label: line
      };
    });

  return {
    present: relevantLines.length > 0,
    usageHcf: extractHighestUsage(text, /(\d+(?:\.\d+)?)\s*hcf\b/gi),
    totalCost: totalLine ? extractLineAmount(totalLine) : (breakdown.length === 1 ? breakdown[0].amount : null),
    tierUsage: tierUsage.slice(0, 10),
    costBreakdown: breakdown.slice(0, 20),
    rawLines: relevantLines.slice(0, 25)
  };
}

function parseSanitationCharges(lines) {
  const relevantLines = getRelevantLines(lines, [
    /\bsewer\b/i,
    /\bsewage\b/i,
    /\bsanitation\b/i,
    /\bwastewater\b/i,
    /\bsolid waste\b/i,
    /\brefuse\b/i,
    /\btrash\b/i,
    /\brecycling\b/i,
    /\bstormwater\b/i
  ]);

  const breakdown = relevantLines
    .map(makeBreakdownEntry)
    .filter(Boolean);
  const totalLine = relevantLines.find(line => /total.*(?:sewer|sanitation|waste)|(?:sewer|sanitation|waste).*total|current sewer charges|current sanitation charges/i.test(line));
  const usageBasisLine = relevantLines.find(line => /usage|basis|hcf|gallon|dwelling|unit/i.test(line));
  const solidWaste = breakdown.filter(entry => /solid waste|refuse|trash|recycling/i.test(entry.label));

  return {
    present: relevantLines.length > 0,
    usageBasis: usageBasisLine || '',
    totalCost: totalLine ? extractLineAmount(totalLine) : (breakdown.length === 1 ? breakdown[0].amount : null),
    costBreakdown: breakdown.slice(0, 20),
    solidWaste: solidWaste.slice(0, 10),
    rawLines: relevantLines.slice(0, 25)
  };
}

// ── Lists ─────────────────────────────────────────────────────────────────────

// Get lists data
function getListsData() {
  const data = loadHouseData();
  return data.lists || getDefaultHouseData().lists;
}

// Save lists data
function saveListsData(listsData) {
  const data = loadHouseData();
  data.lists = listsData;
  return saveHouseData(data);
}

// Get all categories
function getCategories() {
  return getListsData().categories || [];
}

// Add a category (if it doesn't already exist)
function addCategory(name) {
  const listsData = getListsData();
  const trimmed = (name || '').trim();
  if (!trimmed) {
    return { success: false, error: 'Category name is required' };
  }
  if (listsData.categories.some(c => c.name.toLowerCase() === trimmed.toLowerCase())) {
    return { success: false, error: 'Category already exists' };
  }
  listsData.categories.push({ id: Date.now().toString(), name: trimmed });
  return saveListsData(listsData);
}

// Delete a category
function deleteCategory(id) {
  const listsData = getListsData();
  listsData.categories = listsData.categories.filter(c => c.id !== id);
  return saveListsData(listsData);
}

// Add a list
function addList(list) {
  const listsData = getListsData();
  listsData.lists.push({
    id: Date.now().toString(),
    name: list.name,
    description: list.description || '',
    category: list.category || '',
    items: [],
    createdDate: new Date().toISOString()
  });
  return saveListsData(listsData);
}

// Update a list
function updateList(id, list) {
  const listsData = getListsData();
  const index = listsData.lists.findIndex(l => l.id === id);
  if (index === -1) {
    return { success: false, error: 'List not found' };
  }
  listsData.lists[index] = { ...listsData.lists[index], ...list, id };
  return saveListsData(listsData);
}

// Delete a list
function deleteList(id) {
  const listsData = getListsData();
  listsData.lists = listsData.lists.filter(l => l.id !== id);
  return saveListsData(listsData);
}

// Add an item to a list
function addListItem(listId, item) {
  const listsData = getListsData();
  const list = listsData.lists.find(l => l.id === listId);
  if (!list) {
    return { success: false, error: 'List not found' };
  }
  list.items.push({
    id: Date.now().toString(),
    name: item.name,
    description: item.description || '',
    createdDate: new Date().toISOString()
  });
  return saveListsData(listsData);
}

// Update an item in a list
function updateListItem(listId, itemId, item) {
  const listsData = getListsData();
  const list = listsData.lists.find(l => l.id === listId);
  if (!list) {
    return { success: false, error: 'List not found' };
  }
  const index = list.items.findIndex(i => i.id === itemId);
  if (index === -1) {
    return { success: false, error: 'Item not found' };
  }
  list.items[index] = { ...list.items[index], ...item, id: itemId };
  return saveListsData(listsData);
}

// Delete an item from a list
function deleteListItem(listId, itemId) {
  const listsData = getListsData();
  const list = listsData.lists.find(l => l.id === listId);
  if (!list) {
    return { success: false, error: 'List not found' };
  }
  list.items = list.items.filter(i => i.id !== itemId);
  return saveListsData(listsData);
}

// ── Medications ───────────────────────────────────────────────────────────────

/**
 * Parse medication instructions to estimate daily pill usage.
 * Supports common patterns like:
 *   "Take 1 pill twice daily", "2 tablets once daily",
 *   "1 capsule every 8 hours", "take 3 times a day"
 * Returns null when usage cannot be determined.
 */
function estimateDailyUsageFromInstructions(instructions) {
  if (!instructions || typeof instructions !== 'string') return null;
  const text = instructions.toLowerCase();

  // Determine dose count (e.g., "2 pills", "1 tablet", "take 2")
  let dose = 1;
  const unitDoseMatch = text.match(/(\d+(?:\.\d+)?)\s+(?:pills?|tablets?|capsules?|caps?|tabs?|doses?)/);
  const takeDoseMatch = !unitDoseMatch && text.match(/take\s+(\d+(?:\.\d+)?)(?!\s*times?)/);
  if (unitDoseMatch) {
    dose = parseFloat(unitDoseMatch[1]) || 1;
  } else if (takeDoseMatch) {
    dose = parseFloat(takeDoseMatch[1]) || 1;
  }

  // Determine frequency per day
  let frequency = null;

  const everyHoursMatch = text.match(/every\s+(\d+(?:\.\d+)?)\s+hours?/);
  if (everyHoursMatch) {
    const hours = parseFloat(everyHoursMatch[1]);
    if (hours > 0) frequency = 24 / hours;
  }

  if (frequency === null) {
    if (/\bonce\s+(?:a\s+)?daily|\bone\s+time\s+(?:a\s+|per\s+)?day|\b1\s*x\s*(?:a\s+|per\s+)?day|\bonce\s+per\s+day/.test(text)) {
      frequency = 1;
    } else if (/\btwice\s+(?:a\s+)?daily|\b2\s+times?\s+(?:a\s+|per\s+)?day|\b2\s*x\s*(?:a\s+|per\s+)?day/.test(text)) {
      frequency = 2;
    } else if (/\bthree\s+times?\s+(?:a\s+|per\s+)?day|\b3\s+times?\s+(?:a\s+|per\s+)?day|\b3\s*x\s*(?:a\s+|per\s+)?day/.test(text)) {
      frequency = 3;
    } else if (/\bfour\s+times?\s+(?:a\s+|per\s+)?day|\b4\s+times?\s+(?:a\s+|per\s+)?day|\b4\s*x\s*(?:a\s+|per\s+)?day/.test(text)) {
      frequency = 4;
    } else {
      const timesMatch = text.match(/(\d+)\s+times?\s+(?:a\s+|per\s+)?day/);
      if (timesMatch) frequency = parseFloat(timesMatch[1]);
    }
  }

  if (frequency === null || frequency <= 0) return null;
  return dose * frequency;
}

/**
 * Compute daily pill usage from structured schedule fields.
 * Returns null when structured fields are not set.
 */
function computeDailyUsageFromStructured(med) {
  const pillsPerDose = normalizeMedicationPillsPerDose(med?.pillsPerDose, 1);
  switch (normalizeMedicationScheduleFrequency(med?.scheduleFrequency)) {
    case 'daily': return pillsPerDose * 1;
    case 'twice daily': return pillsPerDose * 2;
    case 'three times daily': return pillsPerDose * 3;
    case 'four times daily': return pillsPerDose * 4;
    case 'weekly': return pillsPerDose / 7;
    default: return null;
  }
}

/**
 * Compute forecast fields for a medication entry.
 * Returns an object with dailyUsage, estimatedRemainingPillCount, daysUntilEmpty, refillNeededDate, alertDate.
 */
function computeMedicationForecast(med, options = {}) {
  const asOfDate = options?.asOfDate && isValidMedicationStatusDate(options.asOfDate)
    ? options.asOfDate
    : getMedicationTodayDate();
  const adherenceRecords = Array.isArray(options?.adherenceRecords)
    ? options.adherenceRecords
    : getMedicationAdherenceRecords().filter(record => record?.medicationId === med?.id);
  const regimenHistory = normalizeMedicationRegimenHistory(med);
  const refillHistory = normalizeMedicationRefillHistory(med);
  const adjustmentHistory = normalizeMedicationPillCountAdjustments(med);
  const refillEntry = getMedicationRefillForDate(med, asOfDate, refillHistory);
  const dailyUsage = getMedicationDailyUsageForDateFromHistory(med, asOfDate, regimenHistory);
  const pillCountSource = refillEntry && refillEntry.pillCount !== null && refillEntry.pillCount !== undefined
    ? refillEntry.pillCount
    : med.pillCount;
  const pillCount = typeof pillCountSource === 'number' ? pillCountSource : parseFloat(pillCountSource);
  const alertThresholdDays = typeof med.alertThresholdDays === 'number'
    ? med.alertThresholdDays
    : parseFloat(med.alertThresholdDays);
  const alertThresholdPillCount = Number.isFinite(alertThresholdDays) && alertThresholdDays >= 0 && dailyUsage !== null && dailyUsage > 0
    ? roundMedicationQuantity(alertThresholdDays * dailyUsage)
    : null;
  const refillDateText = String(refillEntry?.refillDate || med.refillDate || '').trim().slice(0, 10);
  const refillDate = parseMedicationDate(refillDateText);
  const applicableAdjustments = adjustmentHistory.filter(entry => (
    entry.timestamp.slice(0, 10) <= asOfDate
      && (!refillDate || entry.timestamp.slice(0, 10) >= refillDateText)
  ));
  const adjustmentsByDate = new Map();
  applicableAdjustments.forEach(entry => {
    const date = entry.timestamp.slice(0, 10);
    adjustmentsByDate.set(date, (adjustmentsByDate.get(date) || 0) + entry.delta);
  });
  const applyAdjustmentsForDate = date => {
    const delta = adjustmentsByDate.get(date);
    if (delta !== undefined && estimatedRemainingPillCount !== null) {
      estimatedRemainingPillCount = Math.max(0, roundMedicationQuantity(estimatedRemainingPillCount + delta));
      adjustmentsByDate.delete(date);
    }
  };

  let estimatedRemainingPillCount = Number.isFinite(pillCount) && pillCount >= 0 ? pillCount : null;
  let daysUntilEmpty = null;
  let refillNeededDate = null;
  let alertDate = null;
  let belowAlertThreshold = false;
  const adherenceRecordsByDate = adherenceRecords.reduce((map, record) => {
    if (!record?.date) return map;
    if (!map.has(record.date)) {
      map.set(record.date, []);
    }
    map.get(record.date).push(record);
    return map;
  }, new Map());

  if (Number.isFinite(pillCount) && pillCount >= 0) {
    if (refillDate) {
      const targetDate = parseMedicationDate(asOfDate);
      let cursor = new Date(refillDate.getTime());
      const futureRegimenDates = regimenHistory
        .map(entry => entry.effectiveDate)
        .filter(date => date > refillDateText && date <= asOfDate)
        .sort((left, right) => left.localeCompare(right));
      const adherenceDates = Array.from(adherenceRecordsByDate.keys())
        .filter(date => date >= refillDateText && date < asOfDate)
        .sort((left, right) => left.localeCompare(right));
      let nextRegimenDateIndex = 0;
      let nextAdherenceDateIndex = 0;
      const medicationWithRefillAnchor = {
        ...med,
        refillDate: refillDateText
      };

      while (targetDate && cursor < targetDate) {
        const cursorDate = cursor.toISOString().slice(0, 10);
        applyAdjustmentsForDate(cursorDate);
        const regimen = getMedicationRegimenForDateFromHistory(med, cursorDate, regimenHistory);
        const scheduleFrequency = normalizeMedicationScheduleFrequency(regimen?.scheduleFrequency);
        while (futureRegimenDates[nextRegimenDateIndex] && futureRegimenDates[nextRegimenDateIndex] <= cursorDate) {
          nextRegimenDateIndex += 1;
        }
        while (adherenceDates[nextAdherenceDateIndex] && adherenceDates[nextAdherenceDateIndex] < cursorDate) {
          nextAdherenceDateIndex += 1;
        }

        const nextRegimenDate = futureRegimenDates[nextRegimenDateIndex] || asOfDate;
        const nextAdherenceDate = adherenceDates[nextAdherenceDateIndex] || asOfDate;
        const nextAdjustmentDate = Array.from(adjustmentsByDate.keys())
          .filter(date => date > cursorDate)
          .sort((left, right) => left.localeCompare(right))[0] || asOfDate;

        if (scheduleFrequency === 'weekly') {
          const anchorDate = getMedicationWeeklyRegimenAnchorDate(medicationWithRefillAnchor, regimen, regimenHistory, cursorDate);
          const anchor = parseMedicationDate(anchorDate) || cursor;
          const daysSinceAnchor = getMedicationDateDiffInDays(anchor, cursor);
          const periodStart = addMedicationDays(anchor, Math.floor(daysSinceAnchor / 7) * 7);
          const periodEnd = addMedicationDays(periodStart, 7);
          const periodEndDate = periodEnd.toISOString().slice(0, 10);
          const nextWeeklyBreakingRegimenDate = getMedicationNextWeeklyBreakingRegimenDate(
            med,
            futureRegimenDates,
            nextRegimenDateIndex,
            regimenHistory
          );
          const nextBoundaryDate = [periodEndDate, nextWeeklyBreakingRegimenDate, asOfDate]
            .filter(date => date > cursorDate)
            .sort((left, right) => left.localeCompare(right))[0] || asOfDate;
          const nextBoundary = parseMedicationDate(nextBoundaryDate) || targetDate;
          const usage = getMedicationForecastWeeklyUsageForPeriod(
            medicationWithRefillAnchor,
            regimen,
            cursorDate,
            nextBoundaryDate,
            asOfDate,
            adherenceRecordsByDate,
            regimenHistory
          );
          if (usage !== null && Number.isFinite(usage) && usage > 0) {
            estimatedRemainingPillCount = Math.max(0, estimatedRemainingPillCount - usage);
          }
          adjustmentsByDate.forEach((delta, date) => {
            if (date > cursorDate && date <= nextBoundaryDate) {
              estimatedRemainingPillCount = Math.max(0, roundMedicationQuantity(estimatedRemainingPillCount + delta));
              adjustmentsByDate.delete(date);
            }
          });
          cursor = nextBoundary;
          continue;
        }

        if (!adherenceRecordsByDate.has(cursorDate)) {
          const nextBoundaryDate = [nextRegimenDate, nextAdherenceDate, nextAdjustmentDate, asOfDate]
            .filter(date => date > cursorDate)
            .sort((left, right) => left.localeCompare(right))[0] || asOfDate;
          const nextBoundary = parseMedicationDate(nextBoundaryDate) || targetDate;
          const usage = getMedicationDailyUsageForDateFromHistory(med, cursorDate, regimenHistory);
          const segmentDays = getMedicationDateDiffInDays(cursor, nextBoundary);
          if (usage !== null && Number.isFinite(usage) && usage > 0 && segmentDays > 0) {
            estimatedRemainingPillCount = Math.max(0, estimatedRemainingPillCount - (segmentDays * usage));
          }
          cursor = nextBoundary;
          continue;
        }

        const usage = getMedicationForecastUsageForDate(med, cursorDate, adherenceRecordsByDate, regimenHistory);
        if (usage !== null && Number.isFinite(usage) && usage > 0) {
          estimatedRemainingPillCount = Math.max(0, estimatedRemainingPillCount - usage);
        }
        cursor = addMedicationDays(cursor, 1);
      }
    }
    adjustmentsByDate.forEach((delta, date) => {
      if (date <= asOfDate && estimatedRemainingPillCount !== null) {
        estimatedRemainingPillCount = Math.max(0, roundMedicationQuantity(estimatedRemainingPillCount + delta));
      }
    });
    estimatedRemainingPillCount = estimatedRemainingPillCount !== null
      ? Math.max(0, roundMedicationQuantity(estimatedRemainingPillCount))
      : null;
  }

  if (estimatedRemainingPillCount !== null) {
    if (alertThresholdPillCount !== null && estimatedRemainingPillCount <= alertThresholdPillCount) {
      alertDate = asOfDate;
    }

    if (dailyUsage !== null && dailyUsage > 0) {
      let remaining = estimatedRemainingPillCount;
      let cursor = parseMedicationDate(asOfDate) || new Date();
      let dayCount = 0;
      const futureRegimenDates = regimenHistory
        .map(entry => entry.effectiveDate)
        .filter(date => date > asOfDate)
        .sort((left, right) => left.localeCompare(right));
      let nextRegimenDateIndex = 0;
      const medicationWithRefillAnchor = {
        ...med,
        refillDate: refillDateText
      };

      while (remaining > 0 && dayCount < MAX_MEDICATION_FORECAST_DAYS) {
        const cursorDate = cursor.toISOString().slice(0, 10);
        const regimen = getMedicationRegimenForDateFromHistory(med, cursorDate, regimenHistory);
        const scheduleFrequency = normalizeMedicationScheduleFrequency(regimen?.scheduleFrequency);
        while (futureRegimenDates[nextRegimenDateIndex] && futureRegimenDates[nextRegimenDateIndex] <= cursorDate) {
          nextRegimenDateIndex += 1;
        }

        const usage = getMedicationDailyUsageForDateFromHistory(med, cursorDate, regimenHistory);
        if (usage === null || !Number.isFinite(usage) || usage <= 0) {
          dayCount = null;
          break;
        }

        const nextRegimenDate = futureRegimenDates[nextRegimenDateIndex] || null;
        if (scheduleFrequency === 'weekly') {
          const anchorDate = getMedicationWeeklyRegimenAnchorDate(medicationWithRefillAnchor, regimen, regimenHistory, asOfDate);
          const anchor = parseMedicationDate(anchorDate) || cursor;
          const daysSinceAnchor = getMedicationDateDiffInDays(anchor, cursor);
          const periodStart = addMedicationDays(anchor, Math.floor(daysSinceAnchor / 7) * 7);
          const periodEnd = addMedicationDays(periodStart, 7);
          const nextWeeklyBreakingRegimenDate = getMedicationNextWeeklyBreakingRegimenDate(
            med,
            futureRegimenDates,
            nextRegimenDateIndex,
            regimenHistory
          );
          const nextBoundary = nextWeeklyBreakingRegimenDate
            ? [periodEnd, parseMedicationDate(nextWeeklyBreakingRegimenDate)].filter(Boolean).sort((left, right) => left - right)[0]
            : periodEnd;
          const segmentDays = Math.max(1, getMedicationDateDiffInDays(cursor, nextBoundary));
          const dose = normalizeMedicationPillsPerDose(regimen?.pillsPerDose, 1);

          if (!alertDate && alertThresholdPillCount !== null && remaining > alertThresholdPillCount && nextBoundary.getTime() === periodEnd.getTime()) {
            const nextRemaining = remaining - dose;
            if (nextRemaining <= alertThresholdPillCount) {
              alertDate = periodEnd.toISOString().slice(0, 10);
            }
          }

          if (nextBoundary.getTime() === periodEnd.getTime()) {
            remaining -= dose;
          }
          dayCount += segmentDays;
          cursor = nextBoundary;
          continue;
        }

        const nextRegimenBoundary = nextRegimenDate
          ? (parseMedicationDate(nextRegimenDate) || addMedicationDays(cursor, MAX_MEDICATION_FORECAST_DAYS - dayCount))
          : addMedicationDays(cursor, MAX_MEDICATION_FORECAST_DAYS - dayCount);
        const daysUntilRegimenChange = Math.max(1, getMedicationDateDiffInDays(cursor, nextRegimenBoundary));
        const daysUntilEmptyInSegment = Math.max(1, Math.ceil(remaining / usage));
        const segmentDays = Math.min(daysUntilRegimenChange, daysUntilEmptyInSegment);

        if (!alertDate && alertThresholdPillCount !== null && remaining > alertThresholdPillCount) {
          const pillsToThreshold = remaining - alertThresholdPillCount;
          const daysUntilAlert = Math.max(1, Math.ceil(pillsToThreshold / usage));
          if (daysUntilAlert <= segmentDays) {
            alertDate = addMedicationDays(cursor, daysUntilAlert).toISOString().slice(0, 10);
          }
        }

        remaining -= usage * segmentDays;
        dayCount += segmentDays;
        cursor = addMedicationDays(cursor, segmentDays);
      }

      if (dayCount !== null) {
        daysUntilEmpty = dayCount;
        refillNeededDate = cursor.toISOString().slice(0, 10);
      }
    }
  }

  if (estimatedRemainingPillCount !== null && alertThresholdPillCount !== null) {
    belowAlertThreshold = estimatedRemainingPillCount <= alertThresholdPillCount;
  }

  return {
    dailyUsage,
    alertThresholdPillCount,
    estimatedRemainingPillCount,
    daysUntilEmpty,
    refillNeededDate,
    alertDate,
    belowAlertThreshold
  };
}

function normalizeMedicationPortalUsername(username) {
  return String(username || '').trim();
}

function getMedicationPortalUsernameKey(username) {
  return normalizeMedicationPortalUsername(username).toLowerCase();
}

function isValidMedicationStatusDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return false;
  const parsed = new Date(`${date}T00:00:00`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function getMedicationTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function parseMedicationDate(date) {
  if (!isValidMedicationStatusDate(date)) return null;
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function addMedicationDays(date, days) {
  const nextDate = new Date(date.getTime());
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function getMedicationDateDiffInDays(startDate, endDate) {
  return Math.max(0, Math.floor((endDate.getTime() - startDate.getTime()) / 86400000));
}

function roundMedicationQuantity(value, precision = 2) {
  const normalized = typeof value === 'number' ? value : parseFloat(value);
  if (!Number.isFinite(normalized)) {
    return null;
  }
  const factor = 10 ** precision;
  return Math.round(normalized * factor) / factor;
}

function normalizeMedicationScheduleFrequency(value) {
  return String(value || '').trim();
}

function normalizeMedicationPillsPerDose(value, fallback = 1) {
  const normalized = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(normalized) && normalized > 0 ? normalized : fallback;
}

function normalizeMedicationAdministrationMethod(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return '';
  if (/\b(inject(?:ion|able)?|shot|subcutaneous|sub-?q|subq|intramuscular|intravenous|iv|pen|syringe|autoinjector)\b/.test(normalized)) {
    return 'injectable';
  }
  if (/\b(oral|pill|tablet|capsule|caplet|cap|tab)\b/.test(normalized)) {
    return 'oral';
  }
  return '';
}

function getMedicationAdministrationMethod(medication, regimen = null) {
  const methodCandidates = [
    regimen?.administrationMethod,
    regimen?.route,
    regimen?.form,
    medication?.administrationMethod,
    medication?.route,
    medication?.form
  ];
  const structuredMethod = methodCandidates
    .map(candidate => normalizeMedicationAdministrationMethod(candidate))
    .find(Boolean);
  if (structuredMethod) {
    return structuredMethod;
  }

  const text = [
    regimen?.instructions,
    medication?.instructions,
    medication?.usage,
    medication?.description,
    medication?.name
  ]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (!text) return '';
  if (/\b(inject(?:ion|able)?|shot|subcutaneous|sub-?q|subq|intramuscular|intravenous|iv|pen|syringe|autoinjector)\b/.test(text)) {
    return 'injectable';
  }
  if (/\b(oral|pill|tablet|capsule|caplet|cap|tab)\b/.test(text)) {
    return 'oral';
  }
  return '';
}

function getMedicationDefaultRecordedPillsForDateFromHistory(medication, date, history) {
  const regimen = getMedicationRegimenForDateFromHistory(medication, date, history);
  const scheduleFrequency = normalizeMedicationScheduleFrequency(regimen?.scheduleFrequency);
  const administrationMethod = getMedicationAdministrationMethod(medication, regimen);
  if (scheduleFrequency === 'weekly' && administrationMethod === 'injectable') {
    return normalizeMedicationPillsPerDose(regimen?.pillsPerDose, 1);
  }

  const structuredUsage = computeDailyUsageFromStructured(regimen);
  return structuredUsage !== null
    ? structuredUsage
    : estimateDailyUsageFromInstructions(regimen?.instructions ?? medication?.instructions);
}

function getMedicationInitialRegimenEffectiveDate(medication) {
  const refillDate = String(medication?.refillDate || '').trim().slice(0, 10);
  if (isValidMedicationStatusDate(refillDate)) {
    return refillDate;
  }

  const createdDate = String(medication?.createdDate || '').trim().slice(0, 10);
  if (isValidMedicationStatusDate(createdDate)) {
    return createdDate;
  }

  return getMedicationTodayDate();
}

function createMedicationRegimenEntry(medication, effectiveDate, overrides = {}) {
  const createdAt = String(overrides.createdAt || medication?.createdDate || new Date().toISOString()).trim();
  const pillCountValue = overrides.pillCount !== undefined ? overrides.pillCount : medication?.pillCount;
  const normalizedPillCount = pillCountValue === '' || pillCountValue === null || pillCountValue === undefined
    ? null
    : Number(pillCountValue);
  const administrationMethod = normalizeMedicationAdministrationMethod(
    overrides.administrationMethod !== undefined ? overrides.administrationMethod : medication?.administrationMethod
  );
  const refillEntryId = String(
    overrides.refillEntryId !== undefined ? overrides.refillEntryId : (medication?.refillEntryId || '')
  ).trim();
  return {
    id: String(overrides.id || generateId()),
    effectiveDate,
    scheduleFrequency: normalizeMedicationScheduleFrequency(
      overrides.scheduleFrequency !== undefined ? overrides.scheduleFrequency : medication?.scheduleFrequency
    ),
    pillsPerDose: normalizeMedicationPillsPerDose(
      overrides.pillsPerDose !== undefined ? overrides.pillsPerDose : medication?.pillsPerDose,
      1
    ),
    instructions: String(
      overrides.instructions !== undefined
        ? overrides.instructions
        : (medication?.instructions || '')
    ).trim(),
    administrationMethod,
    pillCount: Number.isFinite(normalizedPillCount) ? normalizedPillCount : null,
    createdAt,
    ...(refillEntryId ? { refillEntryId } : {})
  };
}

function sortMedicationRegimenHistoryEntries(history) {
  return history.sort((left, right) => {
    const dateCompare = String(left.effectiveDate || '').localeCompare(String(right.effectiveDate || ''));
    if (dateCompare !== 0) return dateCompare;
    return String(left.createdAt || '').localeCompare(String(right.createdAt || ''));
  });
}

function normalizeMedicationRegimenHistory(medication) {
  const rawHistory = Array.isArray(medication?.regimenHistory) ? medication.regimenHistory : [];
  const normalizedHistory = rawHistory
    .map(entry => {
      const effectiveDate = String(entry?.effectiveDate || '').trim().slice(0, 10);
      if (!isValidMedicationStatusDate(effectiveDate)) {
        return null;
      }

      return createMedicationRegimenEntry(medication, effectiveDate, entry);
    })
    .filter(Boolean);

  sortMedicationRegimenHistoryEntries(normalizedHistory);

  if (normalizedHistory.length > 0) {
    return normalizedHistory;
  }

  return [createMedicationRegimenEntry(medication, getMedicationInitialRegimenEffectiveDate(medication))];
}

function createMedicationRefillEntry(medication, refillDate, overrides = {}) {
  const createdAt = String(overrides.createdAt || medication?.createdDate || new Date().toISOString()).trim();
  const pillCountValue = overrides.pillCount !== undefined ? overrides.pillCount : medication?.pillCount;
  const normalizedPillCount = pillCountValue === '' || pillCountValue === null || pillCountValue === undefined
    ? null
    : Number(pillCountValue);
  const refillExpiration = String(
    overrides.refillExpiration !== undefined ? overrides.refillExpiration : (medication?.refillExpiration || '')
  ).trim().slice(0, 10);
  return {
    id: String(overrides.id || generateId()),
    refillDate,
    pillCount: Number.isFinite(normalizedPillCount) && normalizedPillCount >= 0 ? normalizedPillCount : null,
    refillExpiration: isValidMedicationStatusDate(refillExpiration) ? refillExpiration : '',
    createdAt
  };
}

function sortMedicationRefillHistoryEntries(history) {
  return history.sort((left, right) => {
    const dateCompare = String(left.refillDate || '').localeCompare(String(right.refillDate || ''));
    if (dateCompare !== 0) return dateCompare;
    return String(left.createdAt || '').localeCompare(String(right.createdAt || ''));
  });
}

function normalizeMedicationRefillHistory(medication) {
  const rawHistory = Array.isArray(medication?.refillHistory) ? medication.refillHistory : [];
  const normalizedHistory = rawHistory
    .map(entry => {
      const refillDate = String(entry?.refillDate || '').trim().slice(0, 10);
      if (!isValidMedicationStatusDate(refillDate)) {
        return null;
      }
      return createMedicationRefillEntry(medication, refillDate, entry);
    })
    .filter(Boolean);

  sortMedicationRefillHistoryEntries(normalizedHistory);

  if (normalizedHistory.length > 0) {
    return normalizedHistory;
  }

  const refillDate = String(medication?.refillDate || '').trim().slice(0, 10);
  const refillExpiration = String(medication?.refillExpiration || '').trim().slice(0, 10);
  const pillCount = medication?.pillCount;
  const hasLegacyRefillData = isValidMedicationStatusDate(refillDate)
    || (pillCount !== undefined && pillCount !== null && pillCount !== '')
    || isValidMedicationStatusDate(refillExpiration);

  if (!hasLegacyRefillData) {
    return [];
  }

  return [createMedicationRefillEntry(
    medication,
    isValidMedicationStatusDate(refillDate) ? refillDate : getMedicationInitialRegimenEffectiveDate(medication),
    { createdAt: medication?.createdDate || new Date().toISOString() }
  )];
}

function getMedicationRefillForDate(medication, date, history) {
  const targetDate = isValidMedicationStatusDate(date) ? date : getMedicationTodayDate();
  const normalizedHistory = Array.isArray(history) ? history : normalizeMedicationRefillHistory(medication);
  let refill = null;

  normalizedHistory.forEach(entry => {
    if (entry.refillDate <= targetDate) {
      refill = entry;
    }
  });

  return refill;
}

function normalizeMedicationPillCountAdjustments(medication) {
  return (Array.isArray(medication?.pillCountAdjustments) ? medication.pillCountAdjustments : [])
    .map(entry => {
      const timestamp = String(entry?.timestamp || '').trim();
      const previousCount = Number(entry?.previousCount);
      const newCount = Number(entry?.newCount);
      const delta = Number(entry?.delta);
      if (
        !timestamp
        || !Number.isFinite(new Date(timestamp).getTime())
        || !Number.isFinite(previousCount)
        || !Number.isFinite(newCount)
        || !Number.isFinite(delta)
      ) {
        return null;
      }
      return {
        id: String(entry?.id || ''),
        timestamp,
        admin: String(entry?.admin || ''),
        previousCount,
        newCount,
        delta,
        note: String(entry?.note || '')
      };
    })
    .filter(Boolean)
    .sort((left, right) => left.timestamp.localeCompare(right.timestamp));
}

function getLatestMedicationRefillEntry(medication, history) {
  const normalizedHistory = Array.isArray(history) ? history : normalizeMedicationRefillHistory(medication);
  return normalizedHistory.length > 0 ? normalizedHistory[normalizedHistory.length - 1] : null;
}

function upsertMedicationRefillHistory(existing, medication, options = {}) {
  const requireRefillDate = options.requireRefillDate === true;
  const requirePillCount = options.requirePillCount === true;
  const refillId = String(options.refillId || medication.refillId || '').trim();
  const refillDateInput = String(medication.refillDate || '').trim().slice(0, 10);
  const pillCountInput = medication.pillCount;
  const refillExpiration = String(medication.refillExpiration || '').trim().slice(0, 10);

  if (requireRefillDate && !refillDateInput) {
    return { success: false, error: 'A refill date is required' };
  }
  if (!isValidMedicationStatusDate(refillDateInput)) {
    return { success: false, error: 'A valid refill date is required' };
  }
  if (requirePillCount && (pillCountInput === '' || pillCountInput === null || pillCountInput === undefined)) {
    return { success: false, error: 'A refill pill count is required' };
  }

  const normalizedPillCount = typeof pillCountInput === 'number' ? pillCountInput : Number(pillCountInput);
  if (!Number.isFinite(normalizedPillCount) || normalizedPillCount < 0) {
    return { success: false, error: 'A valid refill pill count is required' };
  }
  if (refillExpiration && !isValidMedicationStatusDate(refillExpiration)) {
    return { success: false, error: 'A valid refill expiration date is required' };
  }

  const refillHistory = normalizeMedicationRefillHistory(existing);
  const matchingEntryIndex = refillId
    ? refillHistory.findIndex(entry => String(entry.id || '').trim() === refillId)
    : refillHistory.findIndex(entry => entry.refillDate === refillDateInput);
  if (refillId && matchingEntryIndex === -1) {
    return { success: false, error: 'Refill not found' };
  }

  const conflictingEntryIndex = refillHistory.findIndex((entry, index) => (
    entry.refillDate === refillDateInput && index !== matchingEntryIndex
  ));
  if (conflictingEntryIndex >= 0) {
    return { success: false, error: 'A refill entry already exists for this date' };
  }

  const previousEntry = matchingEntryIndex >= 0 ? refillHistory[matchingEntryIndex] : null;
  const fallbackRefill = previousEntry
    ? previousEntry
    : getMedicationRefillForDate(existing, refillDateInput, refillHistory);
  const nextEntry = createMedicationRefillEntry({
    ...existing,
    ...fallbackRefill
  }, refillDateInput, {
    pillCount: normalizedPillCount,
    refillExpiration,
    id: previousEntry ? previousEntry.id : generateId(),
    createdAt: previousEntry ? previousEntry.createdAt : new Date().toISOString()
  });

  if (matchingEntryIndex >= 0) {
    refillHistory[matchingEntryIndex] = nextEntry;
  } else {
    refillHistory.push(nextEntry);
  }
  sortMedicationRefillHistoryEntries(refillHistory);

  return {
    success: true,
    refillHistory,
    refillEntry: nextEntry,
    previousEntry
  };
}

function findMedicationRegimenEntryIndexForRefill(regimenHistory, refillEntry, previousRefillEntry = null) {
  const refillEntryId = String(refillEntry?.id || '').trim();
  if (refillEntryId) {
    const linkedEntryIndex = regimenHistory.findIndex(entry => String(entry?.refillEntryId || '').trim() === refillEntryId);
    if (linkedEntryIndex >= 0) {
      return linkedEntryIndex;
    }
  }

  if (previousRefillEntry?.refillDate) {
    const priorDateIndex = regimenHistory.findIndex(entry => String(entry?.effectiveDate || '') === String(previousRefillEntry.refillDate || ''));
    if (priorDateIndex >= 0) {
      return priorDateIndex;
    }
  }

  return regimenHistory.findIndex(entry => String(entry?.effectiveDate || '') === String(refillEntry?.refillDate || ''));
}

function medicationRegimenEntriesMatchDetails(left, right) {
  return normalizeMedicationScheduleFrequency(left?.scheduleFrequency) === normalizeMedicationScheduleFrequency(right?.scheduleFrequency)
    && normalizeMedicationPillsPerDose(left?.pillsPerDose, 1) === normalizeMedicationPillsPerDose(right?.pillsPerDose, 1)
    && normalizeMedicationAdministrationMethod(left?.administrationMethod) === normalizeMedicationAdministrationMethod(right?.administrationMethod)
    && String(left?.instructions || '').trim() === String(right?.instructions || '').trim();
}

function upsertMedicationRegimenHistoryForRefill(existing, refillEntry, options = {}) {
  const previousRefillEntry = options.previousRefillEntry || null;
  const regimenHistory = Array.isArray(options.regimenHistory)
    ? options.regimenHistory.map(entry => ({ ...entry }))
    : normalizeMedicationRegimenHistory(existing);
  const linkedEntryIndex = findMedicationRegimenEntryIndexForRefill(regimenHistory, refillEntry, previousRefillEntry);
  const targetDateEntryIndex = regimenHistory.findIndex((entry, index) => (
    index !== linkedEntryIndex && String(entry?.effectiveDate || '') === String(refillEntry?.refillDate || '')
  ));
  const refillEntryId = String(refillEntry?.id || '').trim();

  if (targetDateEntryIndex >= 0) {
    const targetEntry = regimenHistory[targetDateEntryIndex];
    regimenHistory[targetDateEntryIndex] = createMedicationRegimenEntry({
      ...existing,
      ...targetEntry
    }, refillEntry.refillDate, {
      pillCount: refillEntry.pillCount,
      id: targetEntry.id,
      createdAt: targetEntry.createdAt,
      scheduleFrequency: targetEntry.scheduleFrequency,
      pillsPerDose: targetEntry.pillsPerDose,
      instructions: targetEntry.instructions,
      administrationMethod: targetEntry.administrationMethod,
      refillEntryId
    });
    if (linkedEntryIndex >= 0) {
      regimenHistory.splice(linkedEntryIndex > targetDateEntryIndex ? linkedEntryIndex : linkedEntryIndex, 1);
    }
    sortMedicationRegimenHistoryEntries(regimenHistory);
    return { success: true, regimenHistory };
  }

  const matchingEntryIndex = linkedEntryIndex;
  const fallbackRegimen = matchingEntryIndex >= 0
    ? regimenHistory[matchingEntryIndex]
    : getMedicationRegimenForDate(existing, refillEntry.refillDate);
  const nextEntry = createMedicationRegimenEntry({
    ...existing,
    ...fallbackRegimen
  }, refillEntry.refillDate, {
    pillCount: refillEntry.pillCount,
    id: matchingEntryIndex >= 0 ? regimenHistory[matchingEntryIndex].id : generateId(),
    createdAt: matchingEntryIndex >= 0 ? regimenHistory[matchingEntryIndex].createdAt : String(refillEntry.createdAt || new Date().toISOString()),
    scheduleFrequency: fallbackRegimen?.scheduleFrequency,
    pillsPerDose: fallbackRegimen?.pillsPerDose,
    instructions: fallbackRegimen?.instructions,
    administrationMethod: fallbackRegimen?.administrationMethod,
    refillEntryId
  });

  if (matchingEntryIndex >= 0) {
    regimenHistory[matchingEntryIndex] = nextEntry;
  } else {
    regimenHistory.push(nextEntry);
  }
  sortMedicationRegimenHistoryEntries(regimenHistory);
  return { success: true, regimenHistory };
}

function deleteMedicationRegimenHistoryForRefill(existing, refillEntry, options = {}) {
  const regimenHistory = Array.isArray(options.regimenHistory)
    ? options.regimenHistory.map(entry => ({ ...entry }))
    : normalizeMedicationRegimenHistory(existing);
  const matchingEntryIndex = findMedicationRegimenEntryIndexForRefill(regimenHistory, refillEntry);
  if (matchingEntryIndex === -1) {
    return { success: true, regimenHistory };
  }

  const matchingEntry = regimenHistory[matchingEntryIndex];
  const previousEntry = regimenHistory
    .filter((entry, index) => index !== matchingEntryIndex && String(entry?.effectiveDate || '') < String(matchingEntry?.effectiveDate || ''))
    .sort((left, right) => {
      const dateCompare = String(left.effectiveDate || '').localeCompare(String(right.effectiveDate || ''));
      if (dateCompare !== 0) return dateCompare;
      return String(left.createdAt || '').localeCompare(String(right.createdAt || ''));
    })
    .pop() || null;

  if (!medicationRegimenEntriesMatchDetails(matchingEntry, previousEntry)) {
    regimenHistory[matchingEntryIndex] = createMedicationRegimenEntry({
      ...existing,
      ...matchingEntry
    }, matchingEntry.effectiveDate, {
      id: matchingEntry.id,
      createdAt: matchingEntry.createdAt,
      scheduleFrequency: matchingEntry.scheduleFrequency,
      pillsPerDose: matchingEntry.pillsPerDose,
      instructions: matchingEntry.instructions,
      administrationMethod: matchingEntry.administrationMethod,
      pillCount: previousEntry?.pillCount ?? null,
      refillEntryId: ''
    });
  } else {
    regimenHistory.splice(matchingEntryIndex, 1);
  }

  sortMedicationRegimenHistoryEntries(regimenHistory);
  return { success: true, regimenHistory };
}

function getMedicationRegimenForDateFromHistory(medication, date, history) {
  const targetDate = isValidMedicationStatusDate(date) ? date : getMedicationTodayDate();
  const normalizedHistory = Array.isArray(history) && history.length > 0
    ? history
    : normalizeMedicationRegimenHistory(medication);
  let regimen = normalizedHistory[0] || null;

  normalizedHistory.forEach(entry => {
    if (entry.effectiveDate <= targetDate) {
      regimen = entry;
    }
  });

  return regimen || createMedicationRegimenEntry(medication, getMedicationInitialRegimenEffectiveDate(medication));
}

function getMedicationRegimenForDate(medication, date) {
  return getMedicationRegimenForDateFromHistory(medication, date, normalizeMedicationRegimenHistory(medication));
}

function getMedicationDailyUsageForDateFromHistory(medication, date, history) {
  const regimen = getMedicationRegimenForDateFromHistory(medication, date, history);
  const structuredUsage = computeDailyUsageFromStructured(regimen);
  return structuredUsage !== null
    ? structuredUsage
    : estimateDailyUsageFromInstructions(regimen?.instructions ?? medication?.instructions);
}

function getMedicationWeeklyRegimenAnchorDate(medication, regimen, history = null, date = getMedicationTodayDate()) {
  const normalizedHistory = Array.isArray(history) && history.length > 0
    ? history
    : normalizeMedicationRegimenHistory(medication);
  const refillHistory = normalizeMedicationRefillHistory(medication);
  const refillEntry = getMedicationRefillForDate(medication, date, refillHistory);
  const hasRegimenHistory = Array.isArray(medication?.regimenHistory) && medication.regimenHistory.length > 0;
  const hasExplicitRefillDate = isValidMedicationStatusDate(medication?.refillDate)
    || (Array.isArray(medication?.refillHistory)
      && medication.refillHistory.some(entry => isValidMedicationStatusDate(entry?.refillDate)));
  const refillAnchorDate = hasExplicitRefillDate
    ? String(refillEntry?.refillDate || '').trim().slice(0, 10)
    : '';
  const regimenEffectiveDate = hasRegimenHistory
    ? String(regimen?.effectiveDate || '').trim().slice(0, 10)
    : '';
  if (!isValidMedicationStatusDate(regimenEffectiveDate)) {
    const createdDate = String(medication?.createdDate || '').trim().slice(0, 10);
    return refillAnchorDate
      || (isValidMedicationStatusDate(createdDate) ? createdDate : getMedicationTodayDate());
  }

  let anchorDate = regimenEffectiveDate;
  const currentIndex = normalizedHistory.findIndex(entry => String(entry?.effectiveDate || '') === regimenEffectiveDate);
  if (currentIndex === -1) {
    return refillAnchorDate && refillAnchorDate > anchorDate ? refillAnchorDate : anchorDate;
  }

  for (let index = currentIndex - 1; index >= 0; index -= 1) {
    const previousEntry = normalizedHistory[index];
    const previousEffectiveDate = String(previousEntry?.effectiveDate || '').trim().slice(0, 10);
    if (refillAnchorDate && previousEffectiveDate < refillAnchorDate) {
      break;
    }
    if (normalizeMedicationScheduleFrequency(previousEntry?.scheduleFrequency) !== 'weekly') {
      break;
    }
    anchorDate = previousEffectiveDate;
  }

  if (refillAnchorDate && refillAnchorDate > anchorDate) {
    return refillAnchorDate;
  }

  return anchorDate || refillAnchorDate || getMedicationInitialRegimenEffectiveDate(medication);
}

function getMedicationWeeklyScheduleForDateFromHistory(medication, date, history = null) {
  const targetDate = isValidMedicationStatusDate(date) ? date : getMedicationTodayDate();
  const normalizedHistory = Array.isArray(history) && history.length > 0
    ? history
    : normalizeMedicationRegimenHistory(medication);
  const regimen = getMedicationRegimenForDateFromHistory(medication, targetDate, normalizedHistory);
  if (normalizeMedicationScheduleFrequency(regimen?.scheduleFrequency) !== 'weekly') {
    return null;
  }

  const target = parseMedicationDate(targetDate);
  if (!target) {
    return null;
  }

  const anchorDate = getMedicationWeeklyRegimenAnchorDate(medication, regimen, normalizedHistory, targetDate);
  const anchor = parseMedicationDate(anchorDate);
  if (!anchor) {
    return null;
  }

  if (targetDate < anchorDate) {
    return {
      regimen,
      anchorDate,
      periodStartDate: null,
      periodEndDate: null,
      isScheduledDate: false
    };
  }

  const daysSinceAnchor = getMedicationDateDiffInDays(anchor, target);
  const periodStart = addMedicationDays(anchor, Math.floor(daysSinceAnchor / 7) * 7);
  const periodEnd = addMedicationDays(periodStart, 7);
  const periodStartDate = periodStart.toISOString().slice(0, 10);

  return {
    regimen,
    anchorDate,
    periodStartDate,
    periodEndDate: periodEnd.toISOString().slice(0, 10),
    isScheduledDate: periodStartDate === targetDate
  };
}

function isMedicationScheduledForDate(medication, date, history = null) {
  const weeklySchedule = getMedicationWeeklyScheduleForDateFromHistory(medication, date, history);
  return weeklySchedule ? weeklySchedule.isScheduledDate : true;
}

function getMedicationRecordedUsageForPeriodFromHistory(medication, startDate, endDate, adherenceRecordsByDate = new Map(), history = null) {
  const normalizedHistory = Array.isArray(history) ? history : normalizeMedicationRegimenHistory(medication);
  let hasRecords = false;
  let usage = 0;

  adherenceRecordsByDate.forEach((records, date) => {
    if (date < startDate || date >= endDate) {
      return;
    }
    hasRecords = true;
    const tookRecords = (records || []).filter(record => record?.status === 'took');
    if (tookRecords.length === 0) {
      return;
    }

    usage += tookRecords.reduce((sum, record) => {
      const explicit = typeof record?.pillsTaken === 'number' ? record.pillsTaken : parseFloat(record?.pillsTaken);
      if (Number.isFinite(explicit) && explicit >= 0) {
        return sum + explicit;
      }
      return sum + getMedicationDefaultRecordedPillsForDateFromHistory(medication, date, normalizedHistory);
    }, 0);
  });

  return hasRecords ? usage : null;
}

function getMedicationForecastWeeklyUsageForPeriod(medication, regimen, periodStartDate, periodEndDate, targetDate, adherenceRecordsByDate = new Map(), history = null) {
  const recordedUsage = getMedicationRecordedUsageForPeriodFromHistory(
    medication,
    periodStartDate,
    periodEndDate,
    adherenceRecordsByDate,
    history
  );
  if (recordedUsage !== null) {
    return recordedUsage;
  }

  const periodLength = getMedicationDateDiffInDays(parseMedicationDate(periodStartDate), parseMedicationDate(periodEndDate));
  if (periodLength < 7 || periodEndDate > targetDate) {
    return 0;
  }

  return normalizeMedicationPillsPerDose(regimen?.pillsPerDose, 1);
}

function getMedicationNextWeeklyBreakingRegimenDate(medication, futureRegimenDates = [], startIndex = 0, history = null) {
  const normalizedHistory = Array.isArray(history) && history.length > 0
    ? history
    : normalizeMedicationRegimenHistory(medication);
  for (let index = startIndex; index < futureRegimenDates.length; index += 1) {
    const date = futureRegimenDates[index];
    const regimen = getMedicationRegimenForDateFromHistory(medication, date, normalizedHistory);
    if (normalizeMedicationScheduleFrequency(regimen?.scheduleFrequency) !== 'weekly') {
      return date;
    }
  }
  return null;
}

function saveMedicationWithRegimenHistory(medsData, index, existing, nextMedicationFields, regimenHistory) {
  const currentRegimen = getMedicationRegimenForDate({
    ...existing,
    ...nextMedicationFields,
    regimenHistory
  }, getMedicationTodayDate());
  medsData.medications[index] = {
    ...existing,
    ...nextMedicationFields,
    scheduleFrequency: currentRegimen.scheduleFrequency,
    pillsPerDose: currentRegimen.pillsPerDose,
    instructions: currentRegimen.instructions !== undefined ? currentRegimen.instructions : existing.instructions,
    administrationMethod: currentRegimen.administrationMethod !== undefined ? currentRegimen.administrationMethod : (existing.administrationMethod || ''),
    pillCount: currentRegimen.pillCount !== undefined ? currentRegimen.pillCount : existing.pillCount,
    regimenHistory,
    id: existing.id
  };
  return saveMedicationsData(medsData);
}

function upsertMedicationRegimenHistory(existing, medication, options = {}) {
  const requireEffectiveDate = options.requireEffectiveDate === true;
  const defaultEffectiveDate = String(options.defaultEffectiveDate || getMedicationTodayDate()).trim();
  const effectiveDateInput = String(medication.regimenEffectiveDate || '').trim();
  const effectiveDate = effectiveDateInput || defaultEffectiveDate;

  if (requireEffectiveDate && !effectiveDateInput) {
    return { success: false, error: 'A regimen effective date is required' };
  }
  if (!isValidMedicationStatusDate(effectiveDate)) {
    return { success: false, error: 'A valid regimen effective date is required' };
  }

  let regimenHistory = normalizeMedicationRegimenHistory(existing);
  const matchingEntryIndex = regimenHistory.findIndex(entry => entry.effectiveDate === effectiveDate);
  const fallbackRegimen = matchingEntryIndex >= 0
    ? regimenHistory[matchingEntryIndex]
    : getMedicationRegimenForDate(existing, effectiveDate);
  const nextEntry = createMedicationRegimenEntry({
    ...existing,
    ...fallbackRegimen
  }, effectiveDate, {
    ...(medication.scheduleFrequency !== undefined ? { scheduleFrequency: medication.scheduleFrequency } : {}),
    ...(medication.pillsPerDose !== undefined ? { pillsPerDose: medication.pillsPerDose } : {}),
    ...(medication.instructions !== undefined ? { instructions: medication.instructions } : {}),
    ...(medication.administrationMethod !== undefined ? { administrationMethod: medication.administrationMethod } : {}),
    ...(medication.pillCount !== undefined ? { pillCount: medication.pillCount } : {}),
    id: matchingEntryIndex >= 0 ? regimenHistory[matchingEntryIndex].id : generateId(),
    createdAt: matchingEntryIndex >= 0 ? regimenHistory[matchingEntryIndex].createdAt : new Date().toISOString()
  });

  if (matchingEntryIndex >= 0) {
    regimenHistory[matchingEntryIndex] = nextEntry;
  } else {
    regimenHistory.push(nextEntry);
  }
  sortMedicationRegimenHistoryEntries(regimenHistory);

  return { success: true, regimenHistory };
}

function getMedicationDailyUsageForDate(medication, date) {
  return getMedicationDailyUsageForDateFromHistory(medication, date, normalizeMedicationRegimenHistory(medication));
}

function getMedicationForecastUsageForDate(medication, date, adherenceRecordsByDate = new Map(), history = null) {
  const matchingRecords = adherenceRecordsByDate.get(date) || [];
  const scheduledDailyUsage = getMedicationDailyUsageForDateFromHistory(medication, date, history);
  if (matchingRecords.length === 0) {
    return scheduledDailyUsage;
  }

  const tookRecords = matchingRecords.filter(record => record?.status === 'took');
  if (tookRecords.length === 0) {
    return 0;
  }

  const explicitPillsTaken = tookRecords
    .map(record => (typeof record?.pillsTaken === 'number' ? record.pillsTaken : parseFloat(record?.pillsTaken)))
    .filter(value => Number.isFinite(value) && value >= 0);

  if (explicitPillsTaken.length === 0) {
    return scheduledDailyUsage;
  }

  let usage = explicitPillsTaken.reduce((sum, value) => sum + value, 0);
  const missingExplicitCount = tookRecords.length - explicitPillsTaken.length;
  if (missingExplicitCount > 0 && scheduledDailyUsage !== null && scheduledDailyUsage > 0) {
    usage += scheduledDailyUsage * missingExplicitCount;
  }

  return usage;
}

// Get medications data
function getMedicationsData() {
  const data = loadHouseData();
  const medications = data.medications || {};
  const defaultMedications = getDefaultHouseData().medications;
  return {
    ...defaultMedications,
    ...medications,
    medications: Array.isArray(medications.medications) ? medications.medications : [],
    portalUsers: Array.isArray(medications.portalUsers) ? medications.portalUsers : [],
    assignments: Array.isArray(medications.assignments) ? medications.assignments : [],
    adherenceRecords: Array.isArray(medications.adherenceRecords) ? medications.adherenceRecords : [],
    accessTokens: Array.isArray(medications.accessTokens) ? medications.accessTokens : [],
    accessTokenSecret: String(medications.accessTokenSecret || '').trim()
  };
}

// Save medications data
function saveMedicationsData(medicationsData) {
  const data = loadHouseData();
  const persistedAccessTokenSecret = String(data.medications?.accessTokenSecret || '').trim();
  data.medications = {
    ...medicationsData,
    accessTokenSecret: String(medicationsData?.accessTokenSecret || '').trim() || persistedAccessTokenSecret
  };
  return saveHouseData(data);
}

// Add a medication
function addMedication(medication) {
  if (!medication.name || !String(medication.name).trim()) {
    return { success: false, error: 'Medication name is required' };
  }
  const medsData = getMedicationsData();
  const createdDate = new Date().toISOString();
  const refillDate = String(medication.refillDate || '').trim().slice(0, 10);
  const refillExpiration = String(medication.refillExpiration || '').trim().slice(0, 10);
  const entry = {
    id: generateId(),
    name: String(medication.name).trim(),
    description: String(medication.description || '').trim(),
    usage: String(medication.usage || '').trim(),
    instructions: String(medication.instructions || '').trim(),
    administrationMethod: normalizeMedicationAdministrationMethod(medication.administrationMethod),
    refillDate: isValidMedicationStatusDate(refillDate) ? refillDate : '',
    pillCount: medication.pillCount !== undefined && medication.pillCount !== ''
      ? Number(medication.pillCount)
      : null,
    refillExpiration: isValidMedicationStatusDate(refillExpiration) ? refillExpiration : '',
    alertThresholdDays: medication.alertThresholdDays !== undefined && medication.alertThresholdDays !== ''
      ? Number(medication.alertThresholdDays)
      : 7,
    asNeeded: medication.asNeeded === true || medication.asNeeded === 'true',
    scheduleFrequency: normalizeMedicationScheduleFrequency(medication.scheduleFrequency),
    pillsPerDose: medication.pillsPerDose !== undefined && medication.pillsPerDose !== ''
      ? normalizeMedicationPillsPerDose(medication.pillsPerDose, 1)
      : 1,
    createdDate
  };
  if (entry.refillDate || entry.pillCount !== null || entry.refillExpiration) {
    entry.refillHistory = [createMedicationRefillEntry(
      entry,
      entry.refillDate || getMedicationInitialRegimenEffectiveDate(entry),
      { createdAt: createdDate }
    )];
  }
  entry.regimenHistory = [createMedicationRegimenEntry(
    entry,
    isValidMedicationStatusDate(medication.regimenEffectiveDate)
      ? medication.regimenEffectiveDate
      : getMedicationInitialRegimenEffectiveDate(entry),
    { createdAt: createdDate }
  )];
  medsData.medications.push(entry);
  return saveMedicationsData(medsData);
}

// Update a medication
function updateMedication(id, medication) {
  const medsData = getMedicationsData();
  const index = medsData.medications.findIndex(m => m.id === id);
  if (index === -1) {
    return { success: false, error: 'Medication not found' };
  }
  const existing = medsData.medications[index];
  const nextScheduleFrequency = medication.scheduleFrequency !== undefined
    ? normalizeMedicationScheduleFrequency(medication.scheduleFrequency)
    : normalizeMedicationScheduleFrequency(existing.scheduleFrequency);
  const nextPillsPerDose = medication.pillsPerDose !== undefined && medication.pillsPerDose !== ''
    ? normalizeMedicationPillsPerDose(medication.pillsPerDose, 1)
    : (medication.pillsPerDose === '' ? 1 : normalizeMedicationPillsPerDose(existing.pillsPerDose, 1));
  const currentRegimen = getMedicationRegimenForDate(existing, getMedicationTodayDate());
  const nextInstructions = medication.instructions !== undefined ? String(medication.instructions).trim() : currentRegimen.instructions;
  const nextAdministrationMethod = medication.administrationMethod !== undefined
    ? normalizeMedicationAdministrationMethod(medication.administrationMethod)
    : normalizeMedicationAdministrationMethod(currentRegimen.administrationMethod || existing.administrationMethod);
  const currentInstructions = String(currentRegimen.instructions || '').trim();
  const nextPillCount = medication.pillCount !== undefined && medication.pillCount !== ''
    ? Number(medication.pillCount)
    : (medication.pillCount === '' ? null : currentRegimen.pillCount);
  const currentPillCount = currentRegimen.pillCount !== undefined && currentRegimen.pillCount !== null
    ? Number(currentRegimen.pillCount)
    : null;
  const scheduleChanged = nextScheduleFrequency !== normalizeMedicationScheduleFrequency(currentRegimen.scheduleFrequency);
  const pillsChanged = nextPillsPerDose !== normalizeMedicationPillsPerDose(currentRegimen.pillsPerDose, 1);
  const instructionsChanged = nextInstructions !== currentInstructions;
  const administrationMethodChanged = nextAdministrationMethod !== normalizeMedicationAdministrationMethod(currentRegimen.administrationMethod || existing.administrationMethod);
  const pillCountChanged = nextPillCount !== currentPillCount;
  let regimenHistory = normalizeMedicationRegimenHistory(existing);

  if (scheduleChanged || pillsChanged || instructionsChanged || administrationMethodChanged || pillCountChanged) {
    const regimenResult = upsertMedicationRegimenHistory(existing, medication, {
      defaultEffectiveDate: getMedicationTodayDate()
    });
    if (!regimenResult.success) {
      return regimenResult;
    }
    regimenHistory = regimenResult.regimenHistory;
  }

  return saveMedicationWithRegimenHistory(medsData, index, existing, {
    name: medication.name !== undefined ? String(medication.name).trim() : existing.name,
    description: medication.description !== undefined ? String(medication.description).trim() : existing.description,
    usage: medication.usage !== undefined ? String(medication.usage).trim() : (existing.usage || ''),
    administrationMethod: medication.administrationMethod !== undefined
      ? normalizeMedicationAdministrationMethod(medication.administrationMethod)
      : (existing.administrationMethod || ''),
    alertThresholdDays: medication.alertThresholdDays !== undefined && medication.alertThresholdDays !== ''
      ? Number(medication.alertThresholdDays)
      : existing.alertThresholdDays,
    asNeeded: medication.asNeeded !== undefined ? (medication.asNeeded === true || medication.asNeeded === 'true') : (existing.asNeeded || false)
  }, regimenHistory);
}

function saveMedicationRegimen(id, medication) {
  const medsData = getMedicationsData();
  const index = medsData.medications.findIndex(m => m.id === id);
  if (index === -1) {
    return { success: false, error: 'Medication not found' };
  }

  const existing = medsData.medications[index];
  const regimenResult = upsertMedicationRegimenHistory(existing, medication, {
    requireEffectiveDate: true
  });
  if (!regimenResult.success) {
    return regimenResult;
  }

  return saveMedicationWithRegimenHistory(medsData, index, existing, {}, regimenResult.regimenHistory);
}

function getMedicationSavedRefillEntry(existing, refillHistory) {
  return getMedicationRefillForDate({
    ...existing,
    refillHistory
  }, getMedicationTodayDate(), refillHistory) || getLatestMedicationRefillEntry({
    ...existing,
    refillHistory
  }, refillHistory);
}

function saveMedicationRefill(id, medication, options = {}) {
  const medsData = getMedicationsData();
  const index = medsData.medications.findIndex(m => m.id === id);
  if (index === -1) {
    return { success: false, error: 'Medication not found' };
  }

  const existing = medsData.medications[index];
  const refillResult = upsertMedicationRefillHistory(existing, medication, {
    requireRefillDate: true,
    requirePillCount: true,
    refillId: options.refillId
  });
  if (!refillResult.success) {
    return refillResult;
  }

  const regimenResult = upsertMedicationRegimenHistoryForRefill(existing, refillResult.refillEntry, {
    previousRefillEntry: refillResult.previousEntry
  });
  if (!regimenResult.success) {
    return regimenResult;
  }

  const refillEntry = getMedicationSavedRefillEntry(existing, refillResult.refillHistory);

  return saveMedicationWithRegimenHistory(medsData, index, existing, {
    refillDate: refillEntry?.refillDate || existing.refillDate || '',
    refillExpiration: refillEntry?.refillExpiration || '',
    refillHistory: refillResult.refillHistory
  }, regimenResult.regimenHistory);
}

function adjustMedicationPillCount(id, adjustment, admin) {
  const medsData = getMedicationsData();
  const index = medsData.medications.findIndex(medication => medication.id === id);
  if (index === -1) {
    return { success: false, error: 'Medication not found' };
  }

  const hasDelta = adjustment?.delta !== undefined;
  const hasCount = adjustment?.count !== undefined;
  if (hasDelta === hasCount) {
    return { success: false, error: 'Provide either a pill-count delta or an exact count' };
  }

  const valueInput = hasDelta ? adjustment.delta : adjustment.count;
  if (
    valueInput === null
    || typeof valueInput === 'boolean'
    || (typeof valueInput === 'string' && !valueInput.trim())
    || !['number', 'string'].includes(typeof valueInput)
  ) {
    return { success: false, error: 'A valid pill count is required' };
  }
  const value = Number(valueInput);
  if (!Number.isFinite(value) || (!hasDelta && value < 0) || (hasDelta && value === 0)) {
    return { success: false, error: 'A valid pill count adjustment is required' };
  }

  const medication = medsData.medications[index];
  const currentCount = computeMedicationForecast(medication).estimatedRemainingPillCount;
  if (!Number.isFinite(currentCount)) {
    return { success: false, error: 'Current pill count is not available for this medication' };
  }

  const newCount = hasDelta ? roundMedicationQuantity(currentCount + value) : roundMedicationQuantity(value);
  if (newCount < 0) {
    return { success: false, error: 'Pill count cannot be less than zero' };
  }
  if (newCount === currentCount) {
    return { success: false, error: 'Pill count is unchanged' };
  }

  const note = String(adjustment.note || '').trim();
  if (note.length > 500) {
    return { success: false, error: 'Adjustment note must be 500 characters or fewer' };
  }

  const adjustmentEntry = {
    id: generateId(),
    timestamp: new Date().toISOString(),
    admin: String(admin || '').trim(),
    previousCount: currentCount,
    newCount,
    delta: roundMedicationQuantity(newCount - currentCount),
    note
  };
  medication.pillCountAdjustments = normalizeMedicationPillCountAdjustments(medication);
  medication.pillCountAdjustments.push(adjustmentEntry);
  const saveResult = saveMedicationsData(medsData);
  return saveResult.success
    ? { success: true, adjustment: adjustmentEntry }
    : saveResult;
}

function updateMedicationRefill(id, refillId, medication) {
  return saveMedicationRefill(id, medication, { refillId });
}

function deleteMedicationRefill(id, refillId) {
  const medsData = getMedicationsData();
  const index = medsData.medications.findIndex(m => m.id === id);
  if (index === -1) {
    return { success: false, error: 'Medication not found' };
  }

  const existing = medsData.medications[index];
  const refillHistory = normalizeMedicationRefillHistory(existing);
  const refillIndex = refillHistory.findIndex(entry => String(entry?.id || '').trim() === String(refillId || '').trim());
  if (refillIndex === -1) {
    return { success: false, error: 'Refill not found' };
  }

  const [deletedRefill] = refillHistory.splice(refillIndex, 1);
  const regimenResult = deleteMedicationRegimenHistoryForRefill(existing, deletedRefill);
  if (!regimenResult.success) {
    return regimenResult;
  }

  const refillEntry = getMedicationSavedRefillEntry(existing, refillHistory);

  return saveMedicationWithRegimenHistory(medsData, index, existing, {
    refillDate: refillEntry?.refillDate || '',
    refillExpiration: refillEntry?.refillExpiration || '',
    refillHistory
  }, regimenResult.regimenHistory);
}

// Delete a medication
function deleteMedication(id) {
  const medsData = getMedicationsData();
  const originalLength = medsData.medications.length;
  medsData.medications = medsData.medications.filter(m => m.id !== id);
  if (medsData.medications.length === originalLength) {
    return { success: false, error: 'Medication not found' };
  }
  medsData.assignments = medsData.assignments.filter(assignment => assignment.medicationId !== id);
  medsData.adherenceRecords = medsData.adherenceRecords.filter(record => record.medicationId !== id);
  return saveMedicationsData(medsData);
}

function getMedicationPortalUsers() {
  return getMedicationsData().portalUsers;
}

function getMedicationPortalUserById(id) {
  return getMedicationPortalUsers().find(user => user.id === id) || null;
}

function getMedicationPortalUserByUsername(username) {
  const usernameKey = getMedicationPortalUsernameKey(username);
  if (!usernameKey) return null;
  return getMedicationPortalUsers().find(user => user.usernameKey === usernameKey) || null;
}

function canUseMedicationPortalUsernameForLocalAccess(username) {
  const usernameKey = getMedicationPortalUsernameKey(username);
  if (!usernameKey) return false;
  return !['api', 'access'].includes(usernameKey);
}

function getMedicationPortalUserByLocalAccessUsername(username) {
  const portalUser = getMedicationPortalUserByUsername(username);
  if (!portalUser || !portalUser.localAccessEnabled) {
    return null;
  }
  return canUseMedicationPortalUsernameForLocalAccess(portalUser.username) ? portalUser : null;
}

function normalizeMedicationAccessScope(scope) {
  const normalized = String(scope || 'medication:access').trim();
  return normalized || 'medication:access';
}

function getMedicationAccessTokenSecret() {
  if (medicationAccessTokenSecret) {
    return medicationAccessTokenSecret;
  }

  const medsData = getMedicationsData();
  const storedSecret = String(medsData.accessTokenSecret || '').trim();
  if (storedSecret) {
    const envSecret = String(process.env.MEDICATION_ACCESS_TOKEN_SECRET || '').trim();
    if (envSecret && envSecret !== storedSecret) {
      console.warn('[House] Ignoring MEDICATION_ACCESS_TOKEN_SECRET because a persisted medication access token secret already exists.');
    }
    medicationAccessTokenSecret = storedSecret;
    return storedSecret;
  }

  const envSecret = String(process.env.MEDICATION_ACCESS_TOKEN_SECRET || '').trim();
  if (envSecret) {
    medsData.accessTokenSecret = envSecret;
    const saveResult = saveMedicationsData(medsData);
    if (!saveResult.success) {
      console.warn('[House] Failed to persist MEDICATION_ACCESS_TOKEN_SECRET; medication access links may not survive restarts:', saveResult.error);
    }
    medicationAccessTokenSecret = envSecret;
    return envSecret;
  }

  const generatedSecret = randomBytes(32).toString('hex');
  medsData.accessTokenSecret = generatedSecret;
  const saveResult = saveMedicationsData(medsData);
  if (!saveResult.success) {
    console.warn('[House] Failed to persist generated medication access token secret; access links may not survive restarts:', saveResult.error);
  } else {
    console.log('[House] MEDICATION_ACCESS_TOKEN_SECRET missing; generated and persisted a medication access token secret so access links remain valid across restarts.');
  }
  medicationAccessTokenSecret = generatedSecret;
  return generatedSecret;
}

function hashMedicationAccessToken(rawToken) {
  const token = String(rawToken || '');
  if (!token) {
    return '';
  }
  const secret = getMedicationAccessTokenSecret();
  return createHash('sha256').update(`${secret}:${token}`).digest('hex');
}

function getMedicationAccessTokens() {
  return getMedicationsData().accessTokens || [];
}

function issueMedicationAccessToken(userId, options = {}) {
  const medsData = getMedicationsData();
  const portalUser = medsData.portalUsers.find(user => user.id === userId);
  if (!portalUser) {
    return { success: false, error: 'Medication portal user not found' };
  }

  const scope = normalizeMedicationAccessScope(options.scope || 'medication:access');
  const ttlMs = Number.isFinite(Number(options.ttlMs)) ? Number(options.ttlMs) : 15 * 60 * 1000;
  const explicitExpiresAt = String(options.expiresAt || '').trim();
  const explicitExpiresAtTime = explicitExpiresAt ? new Date(explicitExpiresAt).getTime() : NaN;
  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = hashMedicationAccessToken(rawToken);
  const createdAt = new Date().toISOString();
  const expiresAt = Number.isFinite(explicitExpiresAtTime)
    ? new Date(explicitExpiresAtTime).toISOString()
    : new Date(Date.now() + ttlMs).toISOString();
  const record = {
    id: generateId(),
    userId: portalUser.id,
    scope,
    tokenHash,
    tokenPrefix: rawToken.slice(0, 12),
    createdAt,
    expiration: String(options.expiration || '').trim(),
    expirationLabel: String(options.expirationLabel || '').trim(),
    expiresAt,
    usedAt: null,
    revoked: false,
    revokedAt: null
  };

  medsData.accessTokens = [...(medsData.accessTokens || []), record];
  const saveResult = saveMedicationsData(medsData);
  return saveResult.success
    ? { ...saveResult, success: true, token: rawToken, record }
    : saveResult;
}

function revokeMedicationAccessToken(tokenOrId, options = {}) {
  const medsData = getMedicationsData();
  const scope = normalizeMedicationAccessScope(options.scope || 'medication:access');
  const identifier = String(tokenOrId || '');

  const accessRecordIndex = medsData.accessTokens.findIndex(record => {
    if (!record) return false;
    if (identifier && record.id === identifier) {
      return true;
    }
    if (identifier && record.tokenHash === hashMedicationAccessToken(identifier)) {
      return true;
    }
    return false;
  });

  if (accessRecordIndex === -1) {
    return { success: false, error: 'Medication access token not found' };
  }

  const current = medsData.accessTokens[accessRecordIndex];
  if (scope && current.scope !== scope) {
    return { success: false, error: 'Medication access token scope mismatch' };
  }

  medsData.accessTokens[accessRecordIndex] = {
    ...current,
    revoked: true,
    revokedAt: new Date().toISOString()
  };

  const saveResult = saveMedicationsData(medsData);
  return saveResult.success ? { ...saveResult, success: true, record: medsData.accessTokens[accessRecordIndex] } : saveResult;
}

function validateMedicationAccessToken(rawToken, options = {}) {
  const token = String(rawToken || '');
  if (!token) {
    return { valid: false, reason: 'missing_token' };
  }

  const scope = normalizeMedicationAccessScope(options.scope || 'medication:access');
  const tokenHash = hashMedicationAccessToken(token);
  const medsData = getMedicationsData();
  const record = medsData.accessTokens.find(entry => entry.tokenHash === tokenHash && entry.scope === scope);

  if (!record) {
    return { valid: false, reason: 'invalid_token' };
  }

  const now = Date.now();
  const expiresAt = new Date(record.expiresAt).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt <= now) {
    return { valid: false, reason: 'expired_token', expiresAt: record.expiresAt };
  }

  if (record.revoked) {
    return { valid: false, reason: 'revoked_token', revokedAt: record.revokedAt };
  }

  if (record.usedAt) {
    return { valid: false, reason: 'used_token', usedAt: record.usedAt };
  }

  const user = medsData.portalUsers.find(entry => entry.id === record.userId);
  if (!user) {
    return { valid: false, reason: 'user_not_found' };
  }

  return {
    valid: true,
    user,
    tokenId: record.id,
    scope: record.scope,
    expiresAt: record.expiresAt,
    createdAt: record.createdAt
  };
}

function verifyMedicationAccessToken(rawToken, options = {}) {
  const validation = validateMedicationAccessToken(rawToken, options);
  if (!validation.valid) {
    return validation;
  }

  const medsData = getMedicationsData();
  const recordIndex = medsData.accessTokens.findIndex(entry => entry.id === validation.tokenId);
  if (recordIndex === -1) {
    return { valid: false, reason: 'token_record_missing' };
  }

  medsData.accessTokens[recordIndex] = {
    ...medsData.accessTokens[recordIndex],
    usedAt: new Date().toISOString()
  };

  const saveResult = saveMedicationsData(medsData);
  if (!saveResult.success) {
    return { valid: false, reason: 'token_persistence_failed', error: saveResult.error };
  }

  return {
    ...validation,
    valid: true,
    usedAt: medsData.accessTokens[recordIndex].usedAt,
    success: true
  };
}

function createMedicationPortalUser(user) {
  const username = normalizeMedicationPortalUsername(user?.username);
  const usernameKey = getMedicationPortalUsernameKey(username);
  const passwordHash = String(user?.passwordHash || '');

  if (!username) {
    return { success: false, error: 'Username is required' };
  }
  if (!/^[A-Za-z0-9_.-]{3,64}$/.test(username)) {
    return { success: false, error: 'Username must be 3-64 characters and use only letters, numbers, ., _, or -' };
  }
  if (!passwordHash) {
    return { success: false, error: 'Password is required' };
  }

  const medsData = getMedicationsData();
  if (medsData.portalUsers.some(existingUser => existingUser.usernameKey === usernameKey)) {
    return { success: false, error: 'Username already exists' };
  }

  const portalUser = {
    id: generateId(),
    username,
    usernameKey,
    passwordHash,
    localAccessEnabled: false,
    createdAt: new Date().toISOString()
  };

  medsData.portalUsers.push(portalUser);
  const saveResult = saveMedicationsData(medsData);
  return saveResult.success
    ? { ...saveResult, user: { id: portalUser.id, username: portalUser.username, createdAt: portalUser.createdAt } }
    : saveResult;
}

function setMedicationPortalLocalAccess(userId, enabled) {
  const medsData = getMedicationsData();
  const portalUserIndex = medsData.portalUsers.findIndex(user => user.id === userId);
  if (portalUserIndex === -1) {
    return { success: false, error: 'Medication portal user not found' };
  }

  const localAccessEnabled = enabled !== false;
  const portalUser = medsData.portalUsers[portalUserIndex];
  if (localAccessEnabled && !canUseMedicationPortalUsernameForLocalAccess(portalUser.username)) {
    return { success: false, error: 'This username cannot be used for a local-network medication link' };
  }

  medsData.portalUsers[portalUserIndex] = {
    ...portalUser,
    localAccessEnabled
  };

  const saveResult = saveMedicationsData(medsData);
  return saveResult.success
    ? { ...saveResult, success: true, user: medsData.portalUsers[portalUserIndex] }
    : saveResult;
}

function getMedicationAssignments() {
  return getMedicationsData().assignments;
}

function setMedicationAssignments(medicationId, userIds) {
  const medsData = getMedicationsData();
  const medication = medsData.medications.find(med => med.id === medicationId);
  if (!medication) {
    return { success: false, error: 'Medication not found' };
  }

  const requestedUserIds = Array.isArray(userIds)
    ? [...new Set(userIds.map(id => String(id || '').trim()).filter(Boolean))]
    : [];
  const validUserIds = new Set(medsData.portalUsers.map(user => user.id));

  if (requestedUserIds.some(userId => !validUserIds.has(userId))) {
    return { success: false, error: 'One or more medication portal users were not found' };
  }

  medsData.assignments = medsData.assignments.filter(assignment => assignment.medicationId !== medicationId);
  const assignedAt = new Date().toISOString();
  requestedUserIds.forEach(userId => {
    medsData.assignments.push({
      id: generateId(),
      medicationId,
      userId,
      assignedAt
    });
  });

  return saveMedicationsData(medsData);
}

function getAssignedMedicationsForUser(userId) {
  const medsData = getMedicationsData();
  const medicationIds = new Set(
    medsData.assignments
      .filter(assignment => assignment.userId === userId)
      .map(assignment => assignment.medicationId)
  );

  return medsData.medications.filter(medication => medicationIds.has(medication.id));
}

function getMedicationAdherenceRecords() {
  return getMedicationsData().adherenceRecords;
}

function recordMedicationAdherence(userId, medicationId, status, date, options = {}) {
  const medsData = getMedicationsData();
  const portalUser = medsData.portalUsers.find(user => user.id === userId);
  if (!portalUser) {
    return { success: false, error: 'Medication portal user not found' };
  }

  const medication = medsData.medications.find(med => med.id === medicationId);
  if (!medication) {
    return { success: false, error: 'Medication not found' };
  }

  const isAssigned = medsData.assignments.some(
    assignment => assignment.userId === userId && assignment.medicationId === medicationId
  );
  if (!isAssigned) {
    return { success: false, error: 'Medication is not assigned to this user' };
  }

  if (!['took', 'not_taken'].includes(status)) {
    return { success: false, error: 'Status must be either "took" or "not_taken"' };
  }

  if (!isValidMedicationStatusDate(date)) {
    return { success: false, error: 'A valid medication date is required' };
  }

  const scheduledPillsTaken = getMedicationDefaultRecordedPillsForDateFromHistory(
    medication,
    date,
    normalizeMedicationRegimenHistory(medication)
  );
  const submittedPillsTaken = options?.pillsTaken;
  const normalizedSubmittedPillsTaken = submittedPillsTaken === undefined || submittedPillsTaken === null || submittedPillsTaken === ''
    ? null
    : (typeof submittedPillsTaken === 'number' ? submittedPillsTaken : parseFloat(submittedPillsTaken));

  if (normalizedSubmittedPillsTaken !== null && (!Number.isFinite(normalizedSubmittedPillsTaken) || normalizedSubmittedPillsTaken < 0)) {
    return { success: false, error: 'Pills taken must be a valid non-negative number' };
  }

  const recordedAt = new Date().toISOString();
  const existingIndex = medsData.adherenceRecords.findIndex(record =>
    record.userId === userId &&
    record.medicationId === medicationId &&
    record.date === date
  );

  const existingRecord = existingIndex >= 0 ? medsData.adherenceRecords[existingIndex] : null;
  const normalizedExistingPillsTaken = existingRecord && existingRecord.pillsTaken !== undefined && existingRecord.pillsTaken !== null && existingRecord.pillsTaken !== ''
    ? parseFloat(existingRecord.pillsTaken)
    : null;
  const pillsTaken = status === 'took'
    ? (normalizedSubmittedPillsTaken !== null
      ? normalizedSubmittedPillsTaken
      : (existingRecord && existingRecord.status === 'took' && Number.isFinite(normalizedExistingPillsTaken)
        ? normalizedExistingPillsTaken
        : scheduledPillsTaken))
    : null;

  let record;
  if (existingIndex >= 0) {
    record = {
      ...existingRecord,
      status,
      pillsTaken,
      recordedAt
    };
    medsData.adherenceRecords[existingIndex] = record;
  } else {
    record = {
      id: generateId(),
      userId,
      medicationId,
      date,
      status,
      pillsTaken,
      recordedAt
    };
    medsData.adherenceRecords.push(record);
  }

  const saveResult = saveMedicationsData(medsData);
  return saveResult.success ? { ...saveResult, record } : saveResult;
}

function getMedicationAdherenceHistory(userId, medicationId) {
  const medication = getMedicationsData().medications.find(entry => entry.id === medicationId) || null;
  const regimenHistory = medication ? normalizeMedicationRegimenHistory(medication) : [];
  return getMedicationAdherenceRecords()
    .filter(record => record.userId === userId && record.medicationId === medicationId)
    .map(record => {
      const regimen = medication ? getMedicationRegimenForDateFromHistory(medication, record.date, regimenHistory) : null;
      const scheduledDailyPillCount = medication ? getMedicationDailyUsageForDateFromHistory(medication, record.date, regimenHistory) : null;
      const defaultRecordedPills = medication ? getMedicationDefaultRecordedPillsForDateFromHistory(medication, record.date, regimenHistory) : null;
      const normalizedPillsTaken = typeof record?.pillsTaken === 'number' ? record.pillsTaken : parseFloat(record?.pillsTaken);
      return {
        ...record,
        pillsTaken: record.status === 'took'
          ? (Number.isFinite(normalizedPillsTaken) ? normalizedPillsTaken : defaultRecordedPills)
          : null,
        scheduledDailyPillCount,
        scheduledPillsPerDose: regimen ? regimen.pillsPerDose : null,
        scheduleFrequency: regimen ? regimen.scheduleFrequency : ''
      };
    })
    .sort((a, b) => {
      const dateCompare = String(b.date || '').localeCompare(String(a.date || ''));
      if (dateCompare !== 0) return dateCompare;
      return String(b.recordedAt || '').localeCompare(String(a.recordedAt || ''));
    });
}

module.exports = {
  init,
  getVacationData,
  saveVacationData,
  getDocumentationData,
  saveDocumentationData,
  addVacationDate,
  updateVacationDate,
  deleteVacationDate,
  addPet,
  updatePet,
  deletePet,
  addDocument,
  updateDocument,
  deleteDocument,
  addInstruction,
  updateInstruction,
  deleteInstruction,
  getMediaCenterData,
  saveMediaCenterData,
  getCarsData,
  saveCarsData,
  getBillsData,
  saveBillsData,
  getBill,
  addBill,
  deleteBill,
  parseUtilityBillFromFile,
  addCar,
  updateCar,
  deleteCar,
  addMaintenanceRecord,
  updateMaintenanceRecord,
  deleteMaintenanceRecord,
  addOdometerReading,
  updateOdometerReading,
  deleteOdometerReading,
  addInsurancePolicy,
  updateInsurancePolicy,
  deleteInsurancePolicy,
  saveCarComplianceRecord,
  deleteCarComplianceRecord,
  addDevice,
  updateDevice,
  deleteDevice,
  addConnection,
  updateConnection,
  deleteConnection,
  getListsData,
  saveListsData,
  getCategories,
  addCategory,
  deleteCategory,
  addList,
  updateList,
  deleteList,
  addListItem,
  updateListItem,
  deleteListItem,
  getMedicationsData,
  saveMedicationsData,
  addMedication,
  updateMedication,
  saveMedicationRegimen,
  saveMedicationRefill,
  adjustMedicationPillCount,
  updateMedicationRefill,
  deleteMedicationRefill,
  deleteMedication,
  getMedicationPortalUsers,
  getMedicationPortalUserById,
  getMedicationPortalUserByUsername,
  getMedicationPortalUserByLocalAccessUsername,
  canUseMedicationPortalUsernameForLocalAccess,
  getMedicationAccessTokens,
  issueMedicationAccessToken,
  revokeMedicationAccessToken,
  validateMedicationAccessToken,
  verifyMedicationAccessToken,
  createMedicationPortalUser,
  setMedicationPortalLocalAccess,
  getMedicationAssignments,
  setMedicationAssignments,
  getAssignedMedicationsForUser,
  getMedicationAdherenceRecords,
  recordMedicationAdherence,
  getMedicationAdherenceHistory,
  getMedicationRegimenForDate,
  isMedicationScheduledForDate,
  getMedicationDailyUsageForDate,
  estimateDailyUsageFromInstructions,
  computeMedicationForecast
};
