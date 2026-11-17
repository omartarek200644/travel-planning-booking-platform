import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';

@Injectable()
export class AuditLogService {
  constructor(
    @InjectModel(AuditLog.name) private auditLogModel: Model<AuditLogDocument>,
  ) {}

  async logAction(params: {
    adminId: string;
    adminEmail: string;
    action: string;
    targetId?: string;
    targetType?: string;
    details?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    const log = new this.auditLogModel({
      adminId: new Types.ObjectId(params.adminId),
      adminEmail: params.adminEmail,
      action: params.action,
      targetId: params.targetId ? new Types.ObjectId(params.targetId) : null,
      targetType: params.targetType,
      details: params.details,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    await log.save();
  }

  async findAll(page = 1, limit = 50): Promise<{ logs: AuditLogDocument[]; total: number; page: number; limit: number }> {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      this.auditLogModel.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.auditLogModel.countDocuments().exec(),
    ]);
    return { logs, total, page, limit };
  }
}