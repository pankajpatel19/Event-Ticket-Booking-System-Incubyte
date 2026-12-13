import { getCorsOptions } from './cors.config';

describe('CORS configuration', () => {
  const previousOrigin = process.env.CORS_ORIGIN;

  afterEach(() => {
    if (previousOrigin === undefined) delete process.env.CORS_ORIGIN;
    else process.env.CORS_ORIGIN = previousOrigin;
  });

  it('allows only the Vite development origin by default', () => {
    delete process.env.CORS_ORIGIN;

    expect(getCorsOptions()).toEqual({ origin: ['http://localhost:5173'] });
  });

  it('allows the configured origin alongside the Vite development origin', () => {
    process.env.CORS_ORIGIN = 'https://tickets.example.com';

    expect(getCorsOptions()).toEqual({
      origin: ['https://tickets.example.com', 'http://localhost:5173'],
    });
  });

  it('does not duplicate the Vite origin when it is configured explicitly', () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173';

    expect(getCorsOptions()).toEqual({
      origin: ['http://localhost:5173'],
    });
  });

  it('ignores an empty configured origin', () => {
    process.env.CORS_ORIGIN = '   ';

    expect(getCorsOptions()).toEqual({
      origin: ['http://localhost:5173'],
    });
  });
});
