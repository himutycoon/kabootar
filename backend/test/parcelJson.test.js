const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const Parcel = require('../src/models/Parcel');

test('handover codes never appear in a parcel sent to clients', () => {
  const parcel = new Parcel({
    userId: new mongoose.Types.ObjectId(), fromCity: 'Delhi', toCity: 'Jaipur', weight: 1,
    pickupOtp: '123456', deliveryOtp: '654321', pickupOtpAttempts: 2,
  });
  const json = JSON.parse(JSON.stringify(parcel));
  assert.equal(json.pickupOtp, undefined);
  assert.equal(json.deliveryOtp, undefined);
  assert.equal(json.pickupOtpAttempts, undefined);
  assert.equal(json.fromCity, 'Delhi');
  assert.equal(parcel.pickupOtp, '123456', 'the server can still read the code');
});
