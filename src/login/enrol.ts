/**
 * What the gate says when enrolment did not work. The reason is the server's
 * own refusal (`useSpace().refusal`), when it gave one.
 */
export const enrolFailure = (refusal: Error | null): string => {
  const reason = refusal?.message.trim()
  return reason ? `Setting up your workspace did not work: ${reason}` : 'Setting up your workspace did not work.'
}
