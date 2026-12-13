import { getCorsOptions } from './cors.config';

describe('CORS configuration', () => {
  const previousOrigin = process.env.FRONTEND_ORIGIN;

  afterEach(() => {
    if (previousOrigin === undefined) delete process.env.FRONTEND_ORIGIN;
    else process.env.FRONTEND_ORIGIN = previousOrigin;
  });

  it('allows the Vite development origin by default', () => {
    delete process.env.FRONTEND_ORIGIN;

    expect(getCorsOptions()).toEqual({ origin: 'http://localhost:5173' });
  });

  it('uses only the configured frontend origin', () => {
    process.env.FRONTEND_ORIGIN = 'https://tickets.example.com';

    expect(getCorsOptions()).toEqual({
      origin: 'https://tickets.example.com',
    });
  });
});
