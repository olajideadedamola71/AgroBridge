import { orderStatuses } from "../data/orderStatuses.js";
import "./OrderStatusTimeline.css";

function OrderStatusTimeline({ status }) {
  const currentIndex = orderStatuses.findIndex(
    (item) => item.value === status,
  );
  const currentStatus = orderStatuses[currentIndex];

  if (!currentStatus) return null;

  return (
    <ol
      className="order-status-timeline"
      aria-label={`Order progress: ${currentStatus.label}`}
    >
      {orderStatuses.map((step, index) => {
        const stepClass =
          index < currentIndex
            ? "is-complete"
            : index === currentIndex
              ? "is-current"
              : "is-future";

        return (
          <li
            className={stepClass}
            key={step.value}
            aria-current={index === currentIndex ? "step" : undefined}
          >
            <span aria-hidden="true">
              {index < currentIndex ? "✓" : index + 1}
            </span>
            <small>{step.label}</small>
          </li>
        );
      })}
    </ol>
  );
}

export default OrderStatusTimeline;
