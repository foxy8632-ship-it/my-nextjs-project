USE cinema_booking;

-- Make sure older installations accept the refund state set by customer cancellations.
ALTER TABLE payments
  MODIFY COLUMN status ENUM('pending', 'paid', 'refund_pending', 'refunded', 'failed') NOT NULL DEFAULT 'pending';
