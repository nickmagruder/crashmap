import { GraphQLError, Kind } from 'graphql'
import type { SelectionSetNode, ValidationContext, ValidationRule } from 'graphql'

// An operation may select each field under one response name. An alias repeats a
// field's whole result, so without this the size of a response has no bound tied
// to the schema and the row cap. Selections are compared as GraphQL merges them:
// across fragments, and across repeated blocks with the same response name.
// A field name identifies one field here because the schema has no interfaces or
// unions.

// The route runs this rule only on documents with no fragment cycles. The cap
// ends a cycle if the rule is used without that check; names below it are not
// compared.
const MAX_LEVELS = 10

export const oneNamePerFieldRule: ValidationRule = (context: ValidationContext) => {
  /** Checks one merged level and those below it. Returns false once an error is reported. */
  function check(selectionSets: SelectionSetNode[], level: number): boolean {
    if (level > MAX_LEVELS) return true

    const fields = new Map<string, { responseName: string; below: SelectionSetNode[] }>()
    const spread = new Set<string>()
    const pending = [...selectionSets]

    // `pending` grows while it is walked, as fragments are expanded.
    for (const { selections } of pending) {
      for (const selection of selections) {
        if (selection.kind === Kind.INLINE_FRAGMENT) {
          pending.push(selection.selectionSet)
        } else if (selection.kind === Kind.FRAGMENT_SPREAD) {
          const name = selection.name.value
          if (spread.has(name)) continue
          spread.add(name)
          const fragment = context.getFragment(name)
          if (fragment) pending.push(fragment.selectionSet)
        } else {
          const name = selection.name.value
          const responseName = selection.alias?.value ?? name
          let field = fields.get(name)
          if (!field) {
            field = { responseName, below: [] }
            fields.set(name, field)
          } else if (field.responseName !== responseName) {
            context.reportError(
              new GraphQLError(`Field "${name}" may be selected under one name only.`, {
                nodes: selection,
              })
            )
            return false
          }
          if (selection.selectionSet) field.below.push(selection.selectionSet)
        }
      }
    }

    return [...fields.values()].every(({ below }) => below.length === 0 || check(below, level + 1))
  }

  return {
    OperationDefinition(operation) {
      check([operation.selectionSet], 1)
    },
  }
}
