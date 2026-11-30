import { BadRequestException, Body, Controller, Get, Module, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import { WorkflowDto } from './dto.js';
import { ErrorDto } from './errors.js';
import { validate } from './validator.js';
import catalogue from '../../shared/catalogue.json' with { type: 'json' };

@Controller()
export class AppController {
  @Get('catalogue') @ApiTags('discovery')
  getCatalogue() { return catalogue; }

  @Post('workflows') @ApiTags('workflows')
  @ApiCreatedResponse({ description: 'saved' })
  @ApiBadRequestResponse({ description: 'structurally invalid workflow', type: ErrorDto })
  create(@Body() wf: WorkflowDto) {
    const errors = validate(wf as any, catalogue);
    if (errors.length) throw new BadRequestException({ errors });
    return { id: 1, ...wf };
  }
}
@Module({ controllers: [AppController] })
export class AppModule {}
