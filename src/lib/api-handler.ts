import { NextRequest, NextResponse } from "next/server"
import type { z } from "zod"
import { withCsrfProtection } from "@/lib/csrf"
import { checkApiPermission, type AdminResource, type Action, type ApiUser } from "@/lib/rbac"
import { rateLimit, perMember, tooManyRequests, type RateLimitConfig } from "@/lib/rate-limit"

type HandlerContext<
  TBody = undefined,
  TParams extends Record<string, string> = Record<string, string>,
> = {
  request: NextRequest
  user: ApiUser
  params: TParams
} & ([TBody] extends [undefined] ? unknown : { body: TBody })

type HandlerConfig<
  TSchema extends z.ZodType | undefined = undefined,
  TParams extends Record<string, string> = Record<string, string>,
> = {
  resource: AdminResource
  action: Action
  csrf?: boolean
  schema?: TSchema
  rateLimit?: Omit<RateLimitConfig, "identifier">
  handler: (
    ctx: HandlerContext<
      TSchema extends z.ZodType ? z.output<TSchema> : undefined,
      TParams
    >
  ) => Promise<NextResponse | Response>
}

export function createHandler<
  TSchema extends z.ZodType | undefined = undefined,
  TParams extends Record<string, string> = Record<string, string>,
>(config: HandlerConfig<TSchema, TParams>) {
  return async (
    request: NextRequest,
    routeContext?: { params: Promise<TParams> }
  ): Promise<NextResponse | Response> => {
    if (config.csrf !== false) {
      const csrfError = withCsrfProtection(request)
      if (csrfError) return csrfError
    }

    const check = await checkApiPermission(config.resource, config.action)
    if (!check.authorized) return check.response

    if (config.rateLimit) {
      const rl = await rateLimit(request, perMember(config.rateLimit as RateLimitConfig, check.user.id))
      if (!rl.success) return tooManyRequests(rl)
    }

    const params = routeContext ? await routeContext.params : ({} as TParams)

    let body: unknown = undefined
    if (config.schema) {
      let raw: unknown
      try {
        raw = await request.json()
      } catch {
        return NextResponse.json(
          { success: false, error: "Invalid request body" },
          { status: 400 }
        )
      }

      const validation = config.schema.safeParse(raw)
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: "Validation failed", details: validation.error.issues },
          { status: 400 }
        )
      }
      body = validation.data
    }

    const ctx = { request, user: check.user, params } as Record<string, unknown>
    if (config.schema) ctx.body = body
    return config.handler(ctx as never)
  }
}
