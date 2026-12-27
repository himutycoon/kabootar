// Trips and parcels can be posted between any cities or towns in India. The admin's launch-city list
// (ServiceCity) no longer limits posting; this only checks that both names look like a place.
const NAME = /^[A-Za-z][A-Za-z .'()-]{1,59}$/;

async function assertRouteAllowed(fromCity, toCity) {
  for (const c of [fromCity, toCity]) {
    if (!NAME.test(String(c ?? '').trim())) {
      const err = new Error('Enter a valid city or town name (letters only, up to 60 characters).');
      err.status = 400;
      throw err;
    }
  }
}

module.exports = { assertRouteAllowed };
