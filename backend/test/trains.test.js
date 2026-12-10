const test = require('node:test');
const assert = require('node:assert');
const { lookupTrain, resolveTrain, normalizeTrainNumber } = require('../src/utils/trains');

test('train number lookup finds the train name', () => {
  const t = lookupTrain('12301');
  assert.equal(t.name, 'Howrah-New Delhi Rajdhani Express');
  assert.equal(t.fromCode, 'HWH');
  assert.equal(lookupTrain(' 12301 ').number, '12301');
  assert.equal(lookupTrain('99999'), null);
});

test('train trips need a number; the name comes from our list or the traveller', () => {
  assert.ok(resolveTrain({ trainNumber: '' }).error, 'number required');
  assert.ok(resolveTrain({ trainNumber: '123' }).error, 'too short');
  assert.deepEqual(resolveTrain({ trainNumber: '12301', trainName: 'ignored' }),
    { trainNumber: '12301', trainName: 'Howrah-New Delhi Rajdhani Express' }, 'known name wins over typed');
  assert.deepEqual(resolveTrain({ trainNumber: '99999' }), { trainNumber: '99999', trainName: '' }, 'unknown train: number alone is fine');
  assert.deepEqual(resolveTrain({ trainNumber: '99999', trainName: '  New  <b>Express</b> ' }),
    { trainNumber: '99999', trainName: 'New bExpress/b' }, 'typed name is cleaned');
  assert.equal(normalizeTrainNumber('2301'), '02301');
});
