// Decides which screen a tapped push notification should open. Pure function, no imports.
// The payload comes from the network, so ids are validated before they become part of a path.
const OBJECT_ID = /^[a-f\d]{24}$/i;

export function routeForNotification(data: unknown, role: 'customer' | 'provider'): string | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as { type?: unknown; relatedEntityId?: unknown };
  const id = typeof d.relatedEntityId === 'string' && OBJECT_ID.test(d.relatedEntityId) ? d.relatedEntityId : null;

  if (role === 'customer') {
    if (d.type === 'token' && id) return `/(customer)/queue/${id}`;
    if (d.type === 'appointment') return '/(customer)/(tabs)/activity';
    return '/(customer)/notifications';
  }
  if (d.type === 'appointment-provider') return '/(provider)/(tabs)/appointments';
  return '/(provider)/(tabs)/dashboard';
}
