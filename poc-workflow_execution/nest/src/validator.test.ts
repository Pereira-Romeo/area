import { describe, it } from 'node:test'
import { expect } from 'expect'
import { validate } from './validator.js';
import catalogue from '../../shared/catalogue.json' with { type: 'json' };
import fixtures from '../../shared/fixtures.json' with { type: 'json' };

describe('workflow validator (shared fixtures)', () => {
  for (const f of fixtures as any[]) {
    it(f.name, () => {
      const errors = validate(f.wf, catalogue);
      expect(errors.length === 0).toBe(f.valid);
    });
  }
});
