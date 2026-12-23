import { afterEach, describe, expect, it, vi } from 'vitest';
import { findPlace, searchPlaces } from './schoolSearch';

const lookup = vi.fn(async (_url: string) => Response.json([]));
vi.stubGlobal('fetch', lookup);
afterEach(() => lookup.mockClear());

describe('schools', () => {
  it.each([
    ['The University of Texas at Austin', 'utexas.edu'],
    ['UT Austin', 'utexas.edu'],
    ['University of California, Los Angeles', 'ucla.edu'],
    ['UCLA', 'ucla.edu'],
    ['UTSA', 'utsa.edu'],
    ['Ohio State University', 'osu.edu'],
    ['Miami University', 'miamioh.edu'],
    ['University of Miami', 'miami.edu'],
    ["St. Edward's University", 'stedwards.edu'],
    ['Amarillo College', 'actx.edu'],
    ['McCombs School of Business, University of Texas at Austin', 'utexas.edu'],
    ['University of Nairobi', 'uonbi.ac.ke'],
  ])('finds %s without sending it anywhere', async (name, domain) => {
    expect((await findPlace(name, true))?.domain).toBe(domain);
    expect(lookup).not.toHaveBeenCalled();
  });

  it.each(['Lincoln High School', "Saint Joseph's College", 'GED', 'College', 'University'])('does not guess for %s', async (name) => {
    lookup.mockImplementation(async () => Response.json([{ name, domain: `${name.toLowerCase().replace(/[^a-z]/g, '')}.com` }, { name, domain: 'other.edu' }]));
    expect(await findPlace(name, true)).toBeNull();
  });

  it('suggests while a name is typed', async () => {
    expect((await searchPlaces('Ohio St', true))[0]).toEqual({ name: 'Ohio State University', domain: 'osu.edu' });
    expect((await searchPlaces('ut', true))[0].domain).toBe('utexas.edu');
    // The full name, which employers' systems know.
    expect((await searchPlaces('Texas A&M', true))[0].name).toBe('Texas A&M University');
    expect((await searchPlaces('Penn St', true))[0].name).toBe('Pennsylvania State University');
    expect(await searchPlaces('Texas', true)).toHaveLength(5);
  });

  it('finds an employer that is a university, and looks other names up as companies', async () => {
    lookup.mockImplementation(async () => Response.json([{ name: 'Coursera', domain: 'coursera.org' }]));
    expect((await findPlace('University of Houston', false))?.domain).toBe('uh.edu');
    expect(lookup).not.toHaveBeenCalled();
    expect((await findPlace('Coursera', true))?.domain).toBe('coursera.org');
  });
});
