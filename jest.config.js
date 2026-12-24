const node = {
  testEnvironment: 'node',
  transform: { '\\.[jt]sx?$': ['babel-jest', { configFile: false, presets: ['babel-preset-expo'] }] },
};

module.exports = {
  projects: [
    { ...node, displayName: 'core', rootDir: '<rootDir>/packages/core' },
    { ...node, displayName: 'functions', rootDir: '<rootDir>/supabase/functions' },
    // Needs the local backend: npm run db:up, then npm run backend in another terminal.
    { ...node, displayName: 'db', rootDir: '<rootDir>/supabase/tests' },
    '<rootDir>/apps/mobile',
  ],
};
