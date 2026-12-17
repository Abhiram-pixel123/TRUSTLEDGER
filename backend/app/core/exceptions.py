class TrustLedgerError(Exception):
    """Base class for expected application errors."""


class HindsightUnavailable(TrustLedgerError):
    """Raised when the Hindsight service cannot complete a requested operation."""


class IdempotencyConflict(TrustLedgerError):
    """Raised when an idempotency key is reused for different content."""
