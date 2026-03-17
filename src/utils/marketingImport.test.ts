import assert from 'node:assert/strict';

import { validateNewsImport, validateSlidesImport } from './marketingImport.ts';

const testCases: Array<{ name: string; run: () => void }> = [
  {
    name: 'validateSlidesImport accepts well-formed slide arrays',
    run: () => {
      const slides = validateSlidesImport([
        {
          id: 1,
          title: 'Hero',
          subtitle: 'Sub',
          description: 'Desc',
          image: 'https://example.com/image.jpg',
          cta: 'Shop',
          color: 'from-blue-600 to-indigo-600',
        },
      ]);

      assert.equal(slides[0].title, 'Hero');
      assert.equal(slides[0].id, 1);
    },
  },
  {
    name: 'validateSlidesImport rejects slides without required fields',
    run: () => {
      assert.throws(
        () => validateSlidesImport([{ id: 1, title: '', subtitle: 'Sub', image: 'x', cta: 'Shop', color: 'blue' }]),
        /must include a title/,
      );
    },
  },
  {
    name: 'validateNewsImport accepts well-formed news arrays',
    run: () => {
      const news = validateNewsImport([{ id: 1, content: 'Breaking news', active: true }]);
      assert.equal(news[0].content, 'Breaking news');
      assert.equal(news[0].active, true);
    },
  },
  {
    name: 'validateNewsImport rejects invalid active flags',
    run: () => {
      assert.throws(
        () => validateNewsImport([{ id: 1, content: 'Breaking news', active: 'yes' }]),
        /boolean active flag/,
      );
    },
  },
  {
    name: 'validateSlidesImport rejects duplicate ids',
    run: () => {
      assert.throws(
        () => validateSlidesImport([
          {
            id: 1,
            title: 'Hero',
            subtitle: 'Sub',
            description: 'Desc',
            image: 'https://example.com/image.jpg',
            cta: 'Shop',
            color: 'from-blue-600 to-indigo-600',
          },
          {
            id: 1,
            title: 'Hero 2',
            subtitle: 'Sub 2',
            description: 'Desc 2',
            image: 'https://example.com/image-2.jpg',
            cta: 'Shop 2',
            color: 'from-orange-600 to-red-600',
          },
        ]),
        /Duplicate id: 1/,
      );
    },
  },
  {
    name: 'validateNewsImport rejects duplicate ids',
    run: () => {
      assert.throws(
        () => validateNewsImport([
          { id: 1, content: 'Breaking news', active: true },
          { id: 1, content: 'Another item', active: false },
        ]),
        /Duplicate id: 1/,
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

console.log(`Marketing import tests passed: ${passed}/${testCases.length}`);
