import { BadRequestException, HttpException, type ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { AllExceptionsFilter } from './http-exception.filter.js';

function mockHost(headersSent = false) {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const response = { headersSent, status, json };
  const request = { method: 'POST', path: '/extract' };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();

  it('returns structured JSON for object HttpException responses', () => {
    const { host, status, json } = mockHost();
    filter.catch(new BadRequestException({ code: 'invalid_body', message: 'Bad' }), host);
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({ code: 'invalid_body', message: 'Bad' });
  });

  it('wraps string HttpException responses', () => {
    const { host, status, json } = mockHost();
    filter.catch(new HttpException('Missing field', 400), host);
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({ statusCode: 400, message: 'Missing field' });
  });

  it('returns generic 500 JSON for unknown errors without leaking stack traces', () => {
    const { host, status, json } = mockHost();
    filter.catch(new Error('secret internal failure'), host);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      statusCode: 500,
      code: 'server_error',
      message: 'Something went wrong. Please try again.',
    });
  });

  it('handles non-Error throws and skips when headers were already sent', () => {
    const first = mockHost();
    filter.catch('boom', first.host);
    expect(first.status).toHaveBeenCalledWith(500);

    const second = mockHost(true);
    filter.catch(new Error('late'), second.host);
    expect(second.status).not.toHaveBeenCalled();

    const third = mockHost(true);
    filter.catch(new BadRequestException('late'), third.host);
    expect(third.status).not.toHaveBeenCalled();
  });
});
