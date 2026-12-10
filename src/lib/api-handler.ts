import { NextRequest, NextResponse } from "next/server"
import type { z } from "zod"
import { withCsrfProtection } from "@/lib/csrf"
import { checkApiPermission, type AdminResource, type Action, type ApiUser } from "@/lib/rbac"

type HandlerContext<
  TBody = undefined,
  TParams extends Record<string, string> = Record<string, string>,
> = {
  request: NextRequest
  user: ApiUser
  params: TParams
  body: TBody
}

type HandlerConfig<
  TSchema extends z.ZodType | undefined = undefined,
  TParams extends Record<string, string> = Record<string, string>,
> = {
  resource: AdminResource
  action: Action
  csrf?: boolean
  schema?: TSchema
  handler: (
    ctx: HandlerContext<
      TSchema extends z.ZodType ? z.output<TSchema> : undefined,
      TParams
    >
  ) => Promise<NextResponse>
}

export function createHandler<
  TSchema extends z.ZodType | undefined = undefined,
  TParams extends Record<string, string> = Record<string, string>,
>(config: HandlerConfig<TSchema, TParams>) {
  return async (
    request: NextRequest,
    routeContext?: { params: Promise<TParams> }
  ): Promise<NextResponse> => {
    if (config.csrf !== false) {
      const csrfError = withCsrfProtection(request)
      if (csrfError) return csrfError
    }

    const check = await checkApiPermission(config.resource, config.action)
    if (!check.authorized) return check.response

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

    return config.handler({
      request,
      user: check.user,
      params,
      body: body as never,
    })
  }
}
