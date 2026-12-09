module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  setupFilesAfterEach: [],
  testTimeout: 15000,
  verbose: true,
  reporter: 'default',
  collectCoverageFrom: ['../server/src/**/*.java', '../client/utils/**/*.js'],
};
