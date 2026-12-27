import { ContentBlock, z } from '@starside-io/verso-schema'

export interface BlockField {
  name: string
  /** TypeScript-like type, derived from the zod schema. */
  type: string
  required: boolean
  /** What the schema or the renderer uses when the field is omitted. */
  default?: unknown
  description: string
}

type AnyZod = z.ZodTypeAny

/** Strip the wrappers zod puts around a type: optional, default, refinements, coercion. */
const unwrap = (schema: AnyZod): AnyZod => {
  if (schema instanceof z.ZodOptional) return unwrap(schema.unwrap())
  if (schema instanceof z.ZodDefault) return unwrap(schema.removeDefault())
  if (schema instanceof z.ZodEffects) return unwrap(schema.innerType())
  return schema
}

/** The object shape of a block schema, looking through `z.lazy` and refinements. */
export const shapeOf = (schema: AnyZod): Record<string, AnyZod> => {
  const inner = unwrap(schema instanceof z.ZodLazy ? schema.schema : schema)
  if (!(inner instanceof z.ZodObject)) throw new Error('Block schema is not an object.')
  return inner.shape
}

export const defaultOf = (schema: AnyZod): unknown =>
  schema instanceof z.ZodDefault ? schema._def.defaultValue() : undefined

// Not zod's own isOptional(): coerced strings accept undefined there.
export const isOptional = (schema: AnyZod): boolean =>
  schema instanceof z.ZodOptional || schema instanceof z.ZodDefault

/** Render a zod type the way it would be written in TypeScript. */
export const describeType = (schema: AnyZod, open: AnyZod[] = []): string => {
  if (schema === (ContentBlock as AnyZod)) return 'ContentBlock'
  if (open.includes(schema)) return 'same shape'
  const t = unwrap(schema)
  const next = [...open, schema]
  if (t instanceof z.ZodNullable) return `${describeType(t.unwrap(), next)} | null`
  if (t instanceof z.ZodLazy) return describeType(t.schema, next)
  if (t instanceof z.ZodString) return 'string'
  if (t instanceof z.ZodNumber) return t.isInt ? 'integer' : 'number'
  if (t instanceof z.ZodBoolean) return 'boolean'
  if (t instanceof z.ZodNull) return 'null'
  if (t instanceof z.ZodLiteral) return JSON.stringify(t.value)
  if (t instanceof z.ZodEnum) {
    return (t.options as string[]).map((o) => JSON.stringify(o)).join(' | ')
  }
  if (t instanceof z.ZodUnion) {
    return (t.options as AnyZod[]).map((o) => describeType(o, next)).join(' | ')
  }
  if (t instanceof z.ZodArray) {
    const item = describeType(t.element, next)
    return item.includes(' | ') ? `(${item})[]` : `${item}[]`
  }
  if (t instanceof z.ZodRecord) {
    return `{ [name]: ${describeType(t.valueSchema, next)} }`
  }
  if (t instanceof z.ZodObject) {
    const fields = Object.entries(t.shape as Record<string, AnyZod>).map(
      ([key, value]) => `${key}${isOptional(value) ? '?' : ''}: ${describeType(value, next)}`,
    )
    return `{ ${fields.join(', ')} }`
  }
  throw new Error(`No description for zod type ${t._def.typeName}.`)
}
