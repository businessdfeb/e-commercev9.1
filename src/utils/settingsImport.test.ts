import assert from 'node:assert/strict';

import { validateSettingsImport } from './settingsImport.ts';

const allowedKeys = new Set([
  'storeName',
  'enableCOD',
  'taxRate',
  'theme',
  'opoKeywords',
]);

const testCases: Array<{ name: string; run: () => void }> = [
  {
    name: 'validateSettingsImport accepts valid mixed settings',
    run: () => {
      const result = validateSettingsImport(
        {
          storeName: 'Imported Store',
          enableCOD: false,
          taxRate: 7,
          theme: 'light',
          opoKeywords: ['one', 'two'],
        },
        allowedKeys,
      );

      assert.equal(result.storeName, 'Imported Store');
      assert.equal(result.enableCOD, false);
      assert.deepEqual(result.opoKeywords, ['one', 'two']);
    },
  },
  {
    name: 'validateSettingsImport rejects wrong boolean types',
    run: () => {
      assert.throws(
        () => validateSettingsImport({ enableCOD: 'false' }, allowedKeys),
        /enableCOD must be a boolean/,
      );
    },
  },
  {
    name: 'validateSettingsImport rejects wrong numeric types',
    run: () => {
      assert.throws(
        () => validateSettingsImport({ taxRate: '7' }, allowedKeys),
        /taxRate must be a number/,
      );
    },
  },
  {
    name: 'validateSettingsImport rejects invalid enum values',
    run: () => {
      assert.throws(
        () => validateSettingsImport({ theme: 'blue' }, allowedKeys),
        /theme has an invalid value/,
      );
    },
  },
  {
    name: 'validateSettingsImport rejects invalid string arrays',
    run: () => {
      assert.throws(
        () => validateSettingsImport({ opoKeywords: ['ok', 1] }, allowedKeys),
        /opoKeywords must be an array of strings/,
      );
    },
  },
];

let passed = 0;

for (const testCase of testCases) {
  testCase.run();
  passed += 1;
  console.log(`PASS ${testCase.name}`);
}

console.log(`Settings import tests passed: ${passed}/${testCases.length}`);
