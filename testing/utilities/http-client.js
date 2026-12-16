const axios = require('axios');
const { config } = require('../config/env');

function createApiClient(extraHeaders = {}) {
  return axios.create({
    baseURL: config.apiBaseUrl,
    timeout: config.timeout,
    validateStatus: () => true,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders
    }
  });
}

async function timedRequest(client, requestConfig) {
  const start = process.hrtime.bigint();
  const response = await client.request(requestConfig);
  const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
  return { response, durationMs: Math.round(durationMs * 100) / 100 };
}

module.exports = { createApiClient, timedRequest };
