#!/usr/bin/env node

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { JSDOM } = require('jsdom');

const repoRoot = path.join(__dirname, '..');
const house = require(path.join(repoRoot, 'modules', 'house.js'));

function log(message) {
  console.log(message);
}

function cleanup(targetPath) {
  if (fs.existsSync(targetPath)) {
    fs.rmSync(targetPath, { recursive: true, force: true });
  }
}

function extractFunction(source, signature) {
  const signatureRegex = new RegExp(`${signature}[\\s\\S]*?\\{`);
  const signatureMatch = source.match(signatureRegex);
  if (!signatureMatch || signatureMatch.index === undefined) {
    throw new Error(`Could not find function signature: ${signature}`);
  }

  const start = signatureMatch.index;
  let depth = 0;

  for (let i = start + signatureMatch[0].length - 1; i < source.length; i++) {
    const ch = source[i];
    if (ch === '{') depth++;
    if (ch === '}') {
      depth--;
      if (depth === 0) {
        return source.slice(start, i + 1);
      }
    }
  }

  throw new Error(`Could not parse function body for: ${signature}`);
}

function testHouseCarsModule() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'house-cars-test-'));
  const dataFilePath = path.join(tempDir, 'house-data.json');

  try {
    house.init({ house: { dataFilePath } });

    const defaultData = JSON.parse(fs.readFileSync(dataFilePath, 'utf8'));
    assert.deepStrictEqual(defaultData.cars, { vehicles: [] }, 'default house data should include cars');
    log('✅ Default house data includes cars');

    let result = house.addCar({
      make: 'Toyota',
      model: 'Camry',
      year: '2021',
      odometer: '42000'
    });
    assert.strictEqual(result.success, true, 'addCar should succeed');

    let carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles.length, 1, 'car should be added');
    const carId = carsData.vehicles[0].id;
    assert.deepStrictEqual(carsData.vehicles[0].maintenance, [], 'new cars should default to empty maintenance');
    assert.deepStrictEqual(carsData.vehicles[0].odometerReadings, [], 'new cars should default to empty odometer readings');
    assert.deepStrictEqual(carsData.vehicles[0].insurance, [], 'new cars should default to empty insurance policies');
    assert.strictEqual(carsData.vehicles[0].oilChangeIntervalMiles, 5000, 'new cars should default oil change interval to 5000');
    log('✅ addCar stores a vehicle with default maintenance');

    result = house.updateCar(carId, { odometer: '42500', model: 'Camry Hybrid' });
    assert.strictEqual(result.success, true, 'updateCar should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].model, 'Camry Hybrid', 'updateCar should update fields');
    assert.strictEqual(carsData.vehicles[0].odometer, '42500', 'updateCar should update odometer');
    log('✅ updateCar updates existing vehicles');

    result = house.addCar({
      make: '',
      model: 'Missing Make',
      year: '2024'
    });
    assert.strictEqual(result.success, false, 'addCar should reject missing required fields');
    assert.strictEqual(result.error, 'Make is required', 'addCar should report validation errors');
    log('✅ addCar validates required fields');

    result = house.addMaintenanceRecord(carId, {
      date: '2026-05-01',
      description: 'Oil Change',
      mileage: '42500',
      notes: 'Synthetic oil'
    });
    assert.strictEqual(result.success, true, 'addMaintenanceRecord should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].maintenance.length, 1, 'maintenance record should be added');
    const recordId = carsData.vehicles[0].maintenance[0].id;
    log('✅ addMaintenanceRecord stores maintenance entries');

    result = house.updateMaintenanceRecord(carId, recordId, {
      description: 'Full Service',
      notes: 'Oil and filters'
    });
    assert.strictEqual(result.success, true, 'updateMaintenanceRecord should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].maintenance[0].description, 'Full Service', 'maintenance description should update');
    assert.strictEqual(carsData.vehicles[0].maintenance[0].notes, 'Oil and filters', 'maintenance notes should update');
    log('✅ updateMaintenanceRecord updates maintenance entries');

    result = house.addMaintenanceRecord(carId, {
      date: '',
      description: ''
    });
    assert.strictEqual(result.success, false, 'addMaintenanceRecord should reject missing required fields');
    assert.strictEqual(result.error, 'Date is required', 'maintenance validation should require a date first');
    log('✅ addMaintenanceRecord validates required fields');

    result = house.deleteMaintenanceRecord(carId, recordId);
    assert.strictEqual(result.success, true, 'deleteMaintenanceRecord should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].maintenance.length, 0, 'maintenance record should be removed');
    log('✅ deleteMaintenanceRecord removes maintenance entries');

    result = house.addOdometerReading(carId, {
      date: '2026-05-10',
      mileage: '43000',
      notes: 'Week 1'
    });
    assert.strictEqual(result.success, true, 'addOdometerReading should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].odometerReadings.length, 1, 'odometer reading should be added');
    const readingId = carsData.vehicles[0].odometerReadings[0].id;
    assert.strictEqual(carsData.vehicles[0].odometerReadings[0].mileage, 43000, 'odometer mileage should be stored as a number');
    log('✅ addOdometerReading stores dated readings');

    result = house.updateOdometerReading(carId, readingId, {
      mileage: '43100',
      notes: 'Updated'
    });
    assert.strictEqual(result.success, true, 'updateOdometerReading should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].odometerReadings[0].mileage, 43100, 'odometer mileage should update');
    assert.strictEqual(carsData.vehicles[0].odometerReadings[0].notes, 'Updated', 'odometer notes should update');
    log('✅ updateOdometerReading updates readings');

    result = house.addOdometerReading(carId, {
      date: '',
      mileage: '-1'
    });
    assert.strictEqual(result.success, false, 'addOdometerReading should reject invalid values');
    assert.strictEqual(result.error, 'Date is required', 'odometer validation should require date first');
    log('✅ addOdometerReading validates required fields');

    result = house.deleteOdometerReading(carId, readingId);
    assert.strictEqual(result.success, true, 'deleteOdometerReading should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].odometerReadings.length, 0, 'odometer reading should be removed');
    log('✅ deleteOdometerReading removes readings');

    result = house.addInsurancePolicy(carId, {
      provider: 'State Farm',
      policyNumber: 'ABC123',
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      monthlyPremium: '120.5',
      annualMileageAllowance: '12000',
      notes: 'Comprehensive'
    });
    assert.strictEqual(result.success, true, 'addInsurancePolicy should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].insurance.length, 1, 'insurance policy should be added');
    const policyId = carsData.vehicles[0].insurance[0].id;
    assert.strictEqual(carsData.vehicles[0].insurance[0].annualMileageAllowance, 12000, 'annual mileage should be stored as a number');
    log('✅ addInsurancePolicy stores policies');

    result = house.updateInsurancePolicy(carId, policyId, {
      monthlyPremium: '135.25',
      notes: 'Updated policy'
    });
    assert.strictEqual(result.success, true, 'updateInsurancePolicy should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].insurance[0].monthlyPremium, 135.25, 'monthly premium should update');
    assert.strictEqual(carsData.vehicles[0].insurance[0].notes, 'Updated policy', 'insurance notes should update');
    log('✅ updateInsurancePolicy updates policies');

    result = house.addInsurancePolicy(carId, {
      provider: '',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      annualMileageAllowance: ''
    });
    assert.strictEqual(result.success, false, 'addInsurancePolicy should reject missing required fields');
    assert.strictEqual(result.error, 'Provider is required', 'insurance validation should require provider first');
    log('✅ addInsurancePolicy validates required fields');

    result = house.deleteInsurancePolicy(carId, policyId);
    assert.strictEqual(result.success, true, 'deleteInsurancePolicy should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles[0].insurance.length, 0, 'insurance policy should be removed');
    log('✅ deleteInsurancePolicy removes policies');

    result = house.deleteCar(carId);
    assert.strictEqual(result.success, true, 'deleteCar should succeed');
    carsData = house.getCarsData();
    assert.strictEqual(carsData.vehicles.length, 0, 'car should be removed');
    log('✅ deleteCar removes vehicles');
  } finally {
    cleanup(tempDir);
  }
}

function testInsurancePeriods() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'house-insurance-test-'));
  try {
    house.init({ house: { dataFilePath: path.join(tempDir, 'house.json') } });
    for (const model of ['One', 'Two', 'Three', 'Four']) {
      assert(house.addCar({ make: 'Test', model, year: '2020' }).success);
    }
    let cars = house.getCarsData().vehicles;
    const [one, two, three, four] = cars.map(car => car.id);
    const initial = {
      provider: 'Provider', policyNumber: 'P1', startDate: '2026-01-01',
      endDate: '2026-12-31', annualMileageAllowance: 12000, monthlyPremium: 100, notes: 'Original'
    };
    assert(house.addInsurancePolicy(one, initial).success);
    cars = house.getCarsData().vehicles;
    const original = cars[0].insurance[0];
    assert(house.addInsurancePolicy(one, {
      ...initial, sourcePeriodId: original.id, changeType: 'renewal', startDate: '2027-01-01',
      endDate: '2027-12-31', termMonths: 12, monthlyPremium: 130, coveredVehicleIds: [one, two]
    }).success);
    cars = house.getCarsData().vehicles;
    assert.deepStrictEqual(cars[0].insurance.find(p => p.id === original.id), original);
    assert.strictEqual(cars[1].insurance.length, 1);
    assert.strictEqual(cars[2].insurance.length, 0);
    const renewal = cars[1].insurance[0];
    assert.deepStrictEqual(cars[0].insurance.find(p => p.id === renewal.id), renewal);
    assert.strictEqual(renewal.previousPeriodId, original.id);
    assert(house.addInsurancePolicy(one, {
      ...original, sourcePeriodId: original.id, changeType: 'update',
      startDate: '2026-07-01', endDate: '2026-12-31', termMonths: 6,
      monthlyPremium: 115, coveredVehicleIds: [one, two]
    }).success, 'a current period should be updateable before its scheduled renewal');
    cars = house.getCarsData().vehicles;
    const currentUpdate = cars[0].insurance.find(p => p.previousPeriodId === original.id);
    const scheduledRenewal = cars[0].insurance.find(p => p.id === renewal.id);
    assert.strictEqual(cars[0].insurance.find(p => p.id === original.id).endDate.slice(0, 10), '2026-06-30');
    assert.strictEqual(scheduledRenewal.previousPeriodId, currentUpdate.id);
    assert.strictEqual(cars[1].insurance.find(p => p.id === scheduledRenewal.id).previousPeriodId, currentUpdate.id);
    assert(house.updateInsurancePolicy(two, renewal.id, { notes: 'Corrected' }).success);
    cars = house.getCarsData().vehicles;
    assert.strictEqual(cars[0].insurance.find(p => p.id === renewal.id).notes, 'Corrected');
    assert(house.addInsurancePolicy(two, {
      ...renewal, sourcePeriodId: renewal.id, changeType: 'update',
      startDate: '2027-07-01', endDate: '2027-12-31', termMonths: 6,
      annualMileageAllowance: 9000, coveredVehicleIds: [two, three]
    }).success);
    cars = house.getCarsData().vehicles;
    const previous = cars[0].insurance.find(p => p.id === renewal.id);
    assert.strictEqual(previous.endDate.slice(0, 10), '2027-06-30');
    assert.strictEqual(previous.termMonths, 6);
    assert.strictEqual(previous.annualMileageAllowance, 12000);
    assert.deepStrictEqual(cars[1].insurance.find(p => p.id === renewal.id), previous);
    const updated = cars[2].insurance[0];
    assert.strictEqual(updated.annualMileageAllowance, 9000);
    assert.deepStrictEqual(cars[1].insurance.find(p => p.id === updated.id), updated);
    assert(!cars[0].insurance.some(p => p.id === updated.id));
    assert(house.updateInsurancePolicy(two, renewal.id, { endDate: '2027-07-01' }).success);
    cars = house.getCarsData().vehicles;
    assert.strictEqual(cars[2].insurance.find(p => p.id === updated.id).startDate.slice(0, 10), '2027-07-02');
    assert.strictEqual(cars[1].insurance.find(p => p.id === renewal.id).termMonths, 6);
    assert(house.updateInsurancePolicy(two, updated.id, { startDate: '2027-07-02' }).success);
    cars = house.getCarsData().vehicles;
    assert.strictEqual(cars[1].insurance.find(p => p.id === renewal.id).endDate.slice(0, 10), '2027-07-01');
    assert.strictEqual(cars[0].insurance.find(p => p.id === renewal.id).endDate.slice(0, 10), '2027-07-01');
    assert(house.updateInsurancePolicy(two, updated.id, { startDate: '2027-07-01' }).success);
    cars = house.getCarsData().vehicles;
    assert.strictEqual(cars[1].insurance.find(p => p.id === renewal.id).endDate.slice(0, 10), '2027-06-30');
    assert(house.updateInsurancePolicy(two, renewal.id, { endDate: '2027-06-29' }).success);
    cars = house.getCarsData().vehicles;
    assert.strictEqual(cars[2].insurance.find(p => p.id === updated.id).startDate.slice(0, 10), '2027-06-30');
    assert(house.updateInsurancePolicy(two, renewal.id, { endDate: '2027-06-30' }).success);
    cars = house.getCarsData().vehicles;
    assert.strictEqual(cars[2].insurance.find(p => p.id === updated.id).startDate.slice(0, 10), '2027-07-01');
    assert.strictEqual(house.updateInsurancePolicy(one, original.id, { endDate: '2027-01-01' }).success, false);
    assert.strictEqual(house.addInsurancePolicy(one, {
      ...initial, sourcePeriodId: original.id, changeType: 'renewal',
      startDate: '2028-01-01', endDate: '2028-12-31', termMonths: 12
    }).success, false);
    assert.strictEqual(house.addInsurancePolicy(two, { ...initial, coveredVehicleIds: [] }).success, false);
    assert.strictEqual(house.addInsurancePolicy(two, { ...initial, coveredVehicleIds: ['missing'] }).success, false);
    assert.strictEqual(house.addInsurancePolicy(two, { ...initial, startDate: '2026-02-30' }).success, false);
    assert.strictEqual(house.addInsurancePolicy(two, { ...initial, termMonths: 0 }).success, false);
    assert.strictEqual(house.addInsurancePolicy(two, { ...initial, monthlyPremium: -1 }).success, false);
    assert.strictEqual(house.addInsurancePolicy(two, { ...initial, annualMileageAllowance: 0 }).success, false);
    const timestampedPolicy = {
      ...initial, startDate: '2026-01-01T12:00:00Z', coveredVehicleIds: [four]
    };
    assert(house.addInsurancePolicy(four, timestampedPolicy).success);
    const timestampedSource = house.getCarsData().vehicles.find(car => car.id === four).insurance[0];
    assert.strictEqual(house.addInsurancePolicy(four, {
      ...timestampedPolicy, sourcePeriodId: timestampedSource.id, changeType: 'update',
      startDate: '2026-01-02', coveredVehicleIds: [four]
    }).success, false, 'dated update must not create a preceding period ending before its start');
    const unchangedTimestampedSource = house.getCarsData().vehicles.find(car => car.id === four).insurance;
    assert.strictEqual(unchangedTimestampedSource.length, 1, 'rejected update must not store a partial period');
    assert.strictEqual(unchangedTimestampedSource[0].endDate, timestampedSource.endDate);
    assert(house.deleteCar(three).success);
    assert(house.updateInsurancePolicy(two, updated.id, { notes: 'Retained deleted-car coverage' }).success);
    cars = house.getCarsData().vehicles;
    assert(cars[1].insurance.find(p => p.id === updated.id).coveredVehicleIds.includes(three));
    assert(house.deleteInsurancePolicy(two, updated.id).success);
    assert(!house.getCarsData().vehicles[1].insurance.some(p => p.id === updated.id));
    log('✅ Insurance renewals, dated updates, shared coverage, and validation');
  } finally {
    cleanup(tempDir);
  }
}

function testStaticIntegration() {
  const serverContent = fs.readFileSync(path.join(repoRoot, 'server.js'), 'utf8');
  const dashboardContent = fs.readFileSync(path.join(repoRoot, 'admin', 'dashboard.html'), 'utf8');

  [
    "/admin/api/house/cars",
    "/admin/api/house/cars/:id",
    "/admin/api/house/cars/:carId/maintenance",
    "/admin/api/house/cars/:carId/maintenance/:recordId",
    "/admin/api/house/cars/:carId/odometer",
    "/admin/api/house/cars/:carId/odometer/:readingId",
    "/admin/api/house/cars/:carId/insurance",
    "/admin/api/house/cars/:carId/insurance/:policyId"
  ].forEach(route => {
    assert(serverContent.includes(route), `server.js should include route ${route}`);
  });
  log('✅ server.js includes Cars API routes');

  [
    "showSubTab('house-cars')",
    'house-cars-section',
    'id="carsList"',
    'function loadCars()',
    'function addCar()',
    'function editCar(id)',
    'function deleteCar(id)',
    'function addMaintenanceRecord(carId)',
    'function editMaintenanceRecord(carId, recordId)',
    'function deleteMaintenanceRecord(carId, recordId)',
    'function loadCarOdometerReadings(carId)',
    'function addOdometerReading(carId)',
    'function editOdometerReading(carId, readingId)',
    'function deleteOdometerReading(carId, readingId)',
    'function loadCarInsurance(carId)',
    'function addInsurancePolicy(carId)',
    'function editInsurancePolicy(carId, policyId)',
    'function deleteInsurancePolicy(carId, policyId)',
    'function computeInsuranceMileageCompliance(policy, odometerReadings, avgMilesPerMonth)',
    'function renderInsuranceMileageCompliance(carId, policyId, complianceData)',
    'function computeMileageAnalysis(readings, maintenanceRecords, oilChangeIntervalMiles)',
    'function renderMileageAnalysis(carId, analysis)'
  ].forEach(snippet => {
    assert(dashboardContent.includes(snippet), `dashboard.html should include ${snippet}`);
  });
  log('✅ dashboard.html includes Cars tab markup and JavaScript hooks');
}

function testCarComplianceRecords() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'house-cars-compliance-'));
  const dataFilePath = path.join(tempDir, 'house-data.json');
  const legacy = { cars: { vehicles: [
    { id: 'legacy', make: 'Old', model: 'Car', year: '2000', maintenance: [{ id: 'm', description: 'Oil' }], insurance: [{ id: 'i' }], odometerReadings: [{ id: 'o' }], oilChangeIntervalMiles: 7000 },
    { id: 'other', make: 'Other', model: 'Car', year: '2001' }
  ] }, vacation: { travelInfo: 'preserve' } };
  try {
    fs.writeFileSync(dataFilePath, JSON.stringify(legacy));
    house.init({ house: { dataFilePath } });
    let car = house.getCarsData().vehicles[0];
    assert.deepStrictEqual(car.smogTests, []);
    assert.deepStrictEqual(car.registrations, []);
    assert.deepStrictEqual(car.maintenance, legacy.cars.vehicles[0].maintenance);
    assert.strictEqual(house.updateCar('legacy', { smogSettings: { mode: 'interval', intervalMonths: 24 } }).success, true);
    for (const interval of [0, -1, 1.5, 'abc', 1201, '']) {
      assert.strictEqual(house.updateCar('legacy', { smogSettings: { mode: 'interval', intervalMonths: interval } }).success, false);
    }
    assert.strictEqual(house.updateCar('legacy', { smogSettings: { mode: 'date', dueDate: '2026-02-30' } }).success, false);
    assert.strictEqual(house.updateCar('legacy', { smogSettings: { mode: 'date', dueDate: '2028-02-29' } }).success, true);
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'smogTests', null, { date: '2026-02-30', result: 'Pass' }).success, false);
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'smogTests', null, { date: '2026-02-28', result: '' }).success, false);
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'smogTests', null, { date: '2026-02-28', result: 'Pass', notes: 'Clean' }).success, true);
    car = house.getCarsData().vehicles[0];
    const smogId = car.smogTests[0].id;
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'smogTests', smogId, { result: 'Fail' }).success, true);
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'smogTests', smogId, { date: 'not-a-date' }).success, false);
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'registrations', null, { date: '2026-01-01', dueStatus: 'date', dueDate: '2025-12-31' }).success, false);
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'registrations', null, { date: '2026-01-01', dueStatus: 'date', dueDate: '2026-02-30' }).success, false);
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'registrations', null, { date: '2026-01-01', dueStatus: 'date', dueDate: '2027-01-01', notes: 'Renewed' }).success, true);
    car = house.getCarsData().vehicles[0];
    const registrationId = car.registrations[0].id;
    assert.strictEqual(house.saveCarComplianceRecord('legacy', 'registrations', registrationId, { dueStatus: 'not-applicable' }).success, true);
    assert.strictEqual(house.saveCarComplianceRecord('other', 'registrations', registrationId, { notes: 'wrong car' }).success, false);
    house.init({ house: { dataFilePath } });
    const persisted = house.getCarsData();
    car = persisted.vehicles[0];
    assert.strictEqual(car.smogTests[0].result, 'Fail');
    assert.strictEqual(car.smogTests[0].notes, 'Clean');
    assert.strictEqual(car.registrations[0].dueStatus, 'not-applicable');
    assert.strictEqual(car.registrations[0].dueDate, '');
    assert.deepStrictEqual(car.insurance, legacy.cars.vehicles[0].insurance);
    assert.deepStrictEqual(car.odometerReadings, legacy.cars.vehicles[0].odometerReadings);
    assert.strictEqual(car.oilChangeIntervalMiles, 7000);
    assert.deepStrictEqual(persisted.vehicles[1].smogTests, []);
    assert.strictEqual(JSON.parse(fs.readFileSync(dataFilePath)).vacation.travelInfo, 'preserve');
    assert.strictEqual(house.deleteCarComplianceRecord('legacy', 'smogTests', smogId).success, true);
    assert.strictEqual(house.deleteCarComplianceRecord('legacy', 'registrations', registrationId).success, true);
    assert.strictEqual(house.deleteCarComplianceRecord('legacy', 'registrations', registrationId).success, false);
    assert.deepStrictEqual(house.getCarsData().vehicles[0].registrations, []);
    log('✅ Smog and registration records validate, persist, and preserve legacy vehicle data');
  } finally {
    cleanup(tempDir);
  }
}

function testCarComplianceDisplay() {
  const source = fs.readFileSync(path.join(repoRoot, 'admin', 'dashboard.html'), 'utf8');
  const context = { Date, Number, Math };
  vm.createContext(context);
  vm.runInContext(
    extractFunction(source, 'function carDueStatus\\s*\\([^)]*\\)\\s*') + '\n' +
    extractFunction(source, 'function getSmogDue\\s*\\([^)]*\\)\\s*'), context
  );
  const today = new Date(2026, 0, 15, 23, 59);
  assert.strictEqual(context.carDueStatus('', 'unknown', today), 'Unknown');
  assert.strictEqual(context.carDueStatus('', 'not-applicable', today), 'Not applicable');
  assert.strictEqual(context.carDueStatus('2026-01-14', 'date', today), 'Overdue: 2026-01-14');
  assert.strictEqual(context.carDueStatus('2026-01-15', 'date', today), 'Upcoming: 2026-01-15');
  assert.strictEqual(context.carDueStatus('2026-02-14', 'date', today), 'Upcoming: 2026-02-14');
  assert.strictEqual(context.carDueStatus('2026-02-15', 'date', today), 'Scheduled: 2026-02-15');
  let due = context.getSmogDue({ smogSettings: { mode: 'interval', intervalMonths: 12 }, smogTests: [{ date: '2024-02-29' }, { date: '2023-01-01' }] });
  assert.strictEqual(due.date, '2025-02-28');
  assert(due.basis.includes('Estimate: 12 months after test on 2024-02-29'));
  due = context.getSmogDue({ smogSettings: { mode: 'interval', intervalMonths: 1 }, smogTests: [{ date: '2024-01-31' }] });
  assert.strictEqual(due.date, '2024-02-29');
  assert.strictEqual(context.getSmogDue({ smogSettings: { mode: 'interval', intervalMonths: 12 }, smogTests: [] }).date, undefined);
  assert.strictEqual(context.getSmogDue({ smogSettings: { mode: 'date', dueDate: '2028-03-01' } }).basis, 'User-entered due date');
  assert(source.includes("renderCarCompliance(car, 'smog')"));
  assert(source.includes("renderCarCompliance(car, 'registrations')"));
  log('✅ Due date calculations and status labels distinguish estimates, unknowns, and overdue dates');
}

function testInsuranceMileageComplianceMessaging() {
  const dashboardContent = fs.readFileSync(path.join(repoRoot, 'admin', 'dashboard.html'), 'utf8');
  const getMileageNumberFn = extractFunction(dashboardContent, 'function getMileageNumber\\s*\\([^)]*\\)\\s*');
  const computeInsuranceMileageComplianceFn = extractFunction(dashboardContent, 'function computeInsuranceMileageCompliance\\s*\\([^)]*\\)\\s*');
  const renderInsuranceMileageComplianceFn = extractFunction(dashboardContent, 'function renderInsuranceMileageCompliance\\s*\\([^)]*\\)\\s*');

  const fixedNowIso = '2026-04-01T00:00:00.000Z';
  const RealDate = Date;
  function MockDate(...args) {
    if (args.length === 0) {
      return new RealDate(fixedNowIso);
    }
    return new RealDate(...args);
  }
  MockDate.now = () => new RealDate(fixedNowIso).getTime();
  MockDate.UTC = RealDate.UTC;
  MockDate.parse = RealDate.parse;
  MockDate.prototype = RealDate.prototype;

  const complianceContainerId = 'insurance-compliance-car-1-policy-1';
  const complianceContainer = { innerHTML: '' };

  const context = {
    Date: MockDate,
    Math,
    Number,
    getMileageNumber: undefined,
    formatMileage: value => (Number.isFinite(value) ? `${Math.round(value)} miles` : 'No data'),
    escapeHtml: value => String(value),
    formatShortMonthYear: value => String(value),
    document: {
      getElementById: id => (id === complianceContainerId ? complianceContainer : null)
    }
  };

  vm.createContext(context);
  vm.runInContext(`${getMileageNumberFn}\n${computeInsuranceMileageComplianceFn}\n${renderInsuranceMileageComplianceFn}`, context);

  const annualMileageAllowance = 1460;
  const avgMilesPerMonth = 130;
  const projectedAnnualMileage = avgMilesPerMonth * 12;

  const policy = {
    startDate: '2026-01-01T00:00:00.000Z',
    endDate: '2026-12-31T23:59:59.000Z',
    annualMileageAllowance,
    provider: 'State Farm'
  };
  const odometerReadings = [
    { date: '2026-01-01T00:00:00.000Z', mileage: 10000 },
    { date: '2026-04-01T00:00:00.000Z', mileage: 10200 }
  ];

  const result = context.computeInsuranceMileageCompliance(policy, odometerReadings, avgMilesPerMonth);
  assert.strictEqual(Math.round(result.expectedMileageToDate), 360, 'expected-to-date pace should be calculated from elapsed policy days');
  assert.strictEqual(result.actualMilesDriven, 200, 'actual miles driven should be computed from baseline and latest reading');
  assert.strictEqual(Math.round(result.delta), -160, 'difference should compare actual miles against expected-to-date pace');
  assert.strictEqual(result.projectedAnnual, projectedAnnualMileage, 'projected annual should annualize monthly average');
  assert.strictEqual(result.isOverLimit, true, 'projection over annual policy allowance should flag warning status');

  context.renderInsuranceMileageCompliance('car-1', 'policy-1', {
    ...result,
    provider: policy.provider,
    startDate: policy.startDate,
    endDate: policy.endDate,
    annualMileageAllowance: policy.annualMileageAllowance
  });

  assert(complianceContainer.innerHTML.includes('Pace to date:'), 'UI should label short-term signal as pace-to-date');
  assert(complianceContainer.innerHTML.includes('Annual projection status:'), 'UI should label long-term signal as annual projection status');
  assert(complianceContainer.innerHTML.includes('even though you are currently under expected pace'), 'UI should explain why under-pace and over-limit warning can both be true');
  log('✅ insurance mileage compliance messaging distinguishes pace-to-date from annual projection');
}

async function testInsurancePeriodUI() {
  const source = fs.readFileSync(path.join(repoRoot, 'admin', 'dashboard.html'), 'utf8');
  const dom = new JSDOM('<details id="car-insurance-a"><div id="insurance-content-a"></div></details>');
  const period = {
    id: 'p', provider: 'Test', policyNumber: '123', startDate: '2026-01-01',
    endDate: '2026-12-31', termMonths: 12, monthlyPremium: 50,
    annualMileageAllowance: 12000, coveredVehicleIds: ['a', 'b', 'removed'], notes: 'Shared'
  };
  let complianceCalls = 0;
  const context = {
    document: dom.window.document, Date, Number, Math,
    currentCarsData: { vehicles: [
      { id: 'a', year: '2020', make: 'A', model: 'One', insurance: [period] },
      { id: 'b', year: '2021', make: 'B', model: 'Two', insurance: [period] }
    ] },
    escapeHtml: value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    getInsurancePolicyStatus: () => ({ color: 'green', icon: '', label: 'Active' }),
    formatCarsCurrency: value => String(value),
    computeMileageAnalysis: () => ({ monthlyAverage: 0 }),
    computeInsuranceMileageCompliance: () => { complianceCalls++; },
    renderInsuranceMileageCompliance: () => {}
  };
  vm.createContext(context);
  for (const name of ['calculateFullMonthsBetween', 'getInsurancePolicyFormData', 'updateInsuranceTermMonths', 'showEditInsurancePolicyForm',
    'showInsurancePeriodForm', 'updateInsuranceRenewalEnd', 'loadCarInsurance']) {
    vm.runInContext(extractFunction(source, `function ${name}\\s*\\([^)]*\\)\\s*`), context);
  }
  await context.loadCarInsurance('a');
  assert.strictEqual(complianceCalls, 0, 'shared allowance must not be evaluated per car');
  assert(dom.window.document.body.textContent.includes('2020 A One, 2021 B Two'));
  context.showEditInsurancePolicyForm('a', 'p');
  const get = id => dom.window.document.getElementById(`insurance-${id}-a`);
  assert(context.getInsurancePolicyFormData('a').coveredVehicleIds.includes('removed'),
    'corrections should retain coverage for cars that have since been deleted');
  get('end-date').value = '2026-07-31';
  get('end-date').dispatchEvent(new dom.window.Event('change'));
  assert.strictEqual(get('term-months').value, '7', 'changing the end date should recalculate the policy term');
  context.showInsurancePeriodForm('a', 'p', 'renewal');
  assert.strictEqual(get('provider').value, 'Test');
  assert.strictEqual(get('start-date').value, '2027-01-01');
  assert.strictEqual(get('end-date').value, '2027-12-31');
  get('term-months').value = '6';
  get('term-months').dispatchEvent(new dom.window.Event('change'));
  assert.strictEqual(get('end-date').value, '2027-06-30');
  assert.strictEqual(dom.window.document.querySelectorAll('#insurance-cars-a input:checked').length, 2);
  context.showInsurancePeriodForm('a', 'p', 'update');
  assert.strictEqual(get('mode').value, 'update');
  assert.strictEqual(get('end-date').value, '2026-12-31');
  log('✅ Insurance period form prefills renewals and avoids shared mileage comparisons');
}

(async () => {
try {
  log('Running Cars feature checks...\n');
  testHouseCarsModule();
  testInsurancePeriods();
  testCarComplianceRecords();
  testCarComplianceDisplay();
  testStaticIntegration();
  testInsuranceMileageComplianceMessaging();
  await testInsurancePeriodUI();
  log('\n🎉 Cars feature checks passed');
} catch (error) {
  console.error('\n❌ Cars feature checks failed');
  console.error(error);
  process.exit(1);
}
})();
