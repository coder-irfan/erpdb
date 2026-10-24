import { PrismaClient } from '@prisma/client'

import { auditLogQueryExtension } from '@/libs/auditTrail'

const globalForPrisma = globalThis

const createPrismaClient = () =>
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error']
  }).$extends(auditLogQueryExtension)

export const prisma = globalForPrisma.prisma || createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
