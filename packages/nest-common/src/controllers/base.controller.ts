import { Body, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import type { InferInsertModel } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { BaseService } from '../services/base.service';

export abstract class BaseController<
  TTable extends PgTable & { id: PgColumn },
> {
  constructor(protected readonly service: BaseService<TTable>) {}

  @Post()
  create(@Body() payload: InferInsertModel<TTable>) {
    return this.service.create(payload);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.service.findById(id);
  }

  @Patch(':id')
  updateById(
    @Param('id') id: string,
    @Body() payload: Partial<InferInsertModel<TTable>>,
  ) {
    return this.service.updateById(id, payload);
  }

  @Delete(':id')
  deleteById(@Param('id') id: string) {
    return this.service.deleteById(id);
  }
}
