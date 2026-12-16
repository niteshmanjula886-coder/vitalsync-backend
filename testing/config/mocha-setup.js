const chai = require('chai');
const { assertSafeTestEnvironment } = require('./env');

assertSafeTestEnvironment();
global.expect = chai.expect;
