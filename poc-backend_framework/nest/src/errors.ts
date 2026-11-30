import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';

export class ErrorDto {
  @ApiProperty({ example: 'invalid_request' })
  code: string;

  @ApiProperty({ type: [String] })
  errors: string[];
}

// One error shape for EVERYTHING: { code, errors[] }
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private paths: Record<string, any> = {}) {}

  // Express answers 404 for a known path + wrong method; RFC 9110 wants 405 + Allow
  private allowed(path: string): string[] | null {
    for (const [tpl, ops] of Object.entries(this.paths)) {
      if (new RegExp('^' + tpl.replace(/\{[^}]+\}/g, '[^/]+') + '$').test(path)) return Object.keys(ops).map((m) => m.toUpperCase());
    }
    return null;
  }

  catch(exc: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const res = http.getResponse();
    let status = exc instanceof HttpException ? exc.getStatus() : 500;
    const allow = status === 404 ? this.allowed(http.getRequest().path) : null;
    if (allow) { status = 405; res.set('Allow', allow.join(', ')); }
    let errors = ['Internal server error'];
    if (exc instanceof HttpException) {
      const b: any = exc.getResponse();
      errors = typeof b === 'string' ? [b] : b.errors ?? (Array.isArray(b.message) ? b.message : [b.message]);
    }
    const code = status === 400 ? 'invalid_request' : status === 404 ? 'not_found' : status === 405 ? 'method_not_allowed' : status >= 500 ? 'internal_error' : 'error';
    res.status(status).json({ code, errors });
  }
}
