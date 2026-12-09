import { useEffect, useRef, useState } from "react";
import "./AgroBridgeAssistant.css";

const roleGreetings = {
  farmer:
    "Hello! I can help with listings, stock, buyer demands, and demo orders. What would you like to know?",
  buyer:
    "Hello! I can help you find produce, compare farmers, use the cart, and understand demo orders. What would you like to know?",
};

const suggestedQuestions = {
  farmer: [
    "How do I add a product?",
    "How can I update a listing price?",
    "How do I manage stock?",
    "Where can I view buyer demands?",
    "How do I manage incoming orders?",
    "How can I improve my listing?",
  ],
  buyer: [
    "How do I find produce?",
    "How can I compare farmer prices?",
    "How do I search and filter?",
    "How do I add items to my cart?",
    "How do I place a demo order?",
    "How do I understand quantities?",
  ],
};

const responses = {
  farmer: [
    {
      keywords: ["register", "sign up", "create a profile", "join as a farmer"],
      answer:
        "Choose Get started, select Farmer, and complete the demo profile form. Your profile is saved in this browser only; there is no password or online account.",
    },
    {
      keywords: [
        "add a product",
        "add product",
        "list tomatoes",
        "list produce",
        "upload my produce",
        "create a listing",
        "add a listing",
      ],
      answer:
        "Open My workspace, choose Create a product listing, then enter the product, category, quantity, unit, price, location, and availability. You can optionally upload a product photo, then choose Save demo listing.",
    },
    {
      keywords: [
        "edit listing",
        "edit product",
        "update listing",
        "update product",
        "change price",
        "update price",
        "price",
      ],
      answer:
        "Open My workspace → Create a product listing. In Your listings, choose Edit, change the price or other details, and save the update. The change is stored in this browser.",
    },
    {
      keywords: ["stock", "inventory", "quantity", "available units"],
      answer:
        "Use Edit beside your listing to update its available quantity. When you accept a demo order request, the requested quantity is deducted from that listing's stock.",
    },
    {
      keywords: ["buyer demand", "demand board", "view demands", "buyer request"],
      answer:
        "Open My workspace and choose View buyer demand board to review requests. You can respond to a buyer demand with a demo offer from there.",
    },
    {
      keywords: [
        "incoming order",
        "order request",
        "manage order",
        "accept order",
        "farmer orders",
      ],
      answer:
        "Open My workspace → View order requests. Review the buyer, quantity, and estimated total, then accept or reject the request. This is a demo flow; it does not collect payment.",
    },
    {
      keywords: [
        "present my product",
        "improve my listing",
        "listing tips",
        "product photo",
        "product image",
        "product presentation",
      ],
      answer:
        "Use a clear, well-lit photo and a specific product name. Include an accurate unit, realistic price, stock quantity, location, and availability so buyers can compare your offer confidently.",
    },
  ],
  buyer: [
    {
      keywords: [
        "find produce",
        "find product",
        "browse produce",
        "marketplace",
        "search for",
      ],
      answer:
        "Open Marketplace to browse available produce. Search by product, seller, or location, and use the category and Lagos location filters to narrow the results.",
    },
    {
      keywords: ["compare", "price comparison", "different farmers", "best price"],
      answer:
        "Listings for the same crop show how many farmer offers are available. Open Details on a listing to compare each seller's price and location, then choose the offer that suits you.",
    },
    {
      keywords: ["search", "filter", "sort", "category", "location filter"],
      answer:
        "Use the marketplace search field for a crop, seller, or location. You can filter by category and Lagos area, set minimum or maximum prices, and sort from low to high or high to low.",
    },
    {
      keywords: ["add to cart", "shopping cart", "cart"],
      answer:
        "Choose Add to cart on a listing. Open Cart to adjust quantities, remove items, and review the estimated total before placing a demo order.",
    },
    {
      keywords: ["place an order", "demo order", "checkout", "order history"],
      answer:
        "Create a buyer demo profile, add produce to your cart, and choose Place demo order. You can follow the request in My orders. No payment is processed, and the order is stored only in this browser.",
    },
    {
      keywords: ["find farmer", "farmer name", "seller details", "who sells", "seller"],
      answer:
        "Each marketplace listing shows the farmer or seller and their Lagos location. Open Details for the full listing information and, where available, a comparison of other farmer offers.",
    },
    {
      keywords: ["quantity", "unit", "basket", "crate", "kilogram", "kg", "stock"],
      answer:
        "Every listing shows its selling unit and available stock. Crates, baskets, bunches, and similar count-based units use whole numbers; kilogram and tonne quantities may be decimal. Keep your order within the displayed stock.",
    },
  ],
};

function createMessage(sender, text) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sender,
    text,
  };
}

function getResponse(message, role) {
  const normalizedMessage = message
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const matchedResponse = responses[role].find((item) =>
    item.keywords.some((keyword) => normalizedMessage.includes(keyword)),
  );

  if (matchedResponse) return matchedResponse.answer;

  return role === "farmer"
    ? "I couldn't match that to a farmer topic yet. I can help with registration, product listings and prices, stock, buyer demands, incoming orders, or listing tips."
    : "I couldn't match that to a buyer topic yet. I can help with finding produce, comparing prices, search and filters, the cart, demo orders, or product quantities.";
}

function AgroBridgeAssistant({ userRole = "" }) {
  const [isOpen, setIsOpen] = useState(false);
  const [role, setRole] = useState(userRole);
  const [message, setMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState(() => [
    createMessage(
      "assistant",
      userRole
        ? roleGreetings[userRole]
        : "Hi, I'm AgroBridge Assistant. Choose a role below and I'll point you to the right marketplace features.",
    ),
  ]);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const replyTimerRef = useRef(null);

  useEffect(() => {
    setRole(userRole || "");
  }, [userRole]);

  useEffect(() => {
    if (isOpen && role) inputRef.current?.focus();
  }, [isOpen, role]);

  useEffect(
    () => () => {
      window.clearTimeout(replyTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages, isTyping]);

  function chooseRole(nextRole) {
    window.clearTimeout(replyTimerRef.current);
    setIsTyping(false);
    setRole(nextRole);
    setMessages([createMessage("assistant", roleGreetings[nextRole])]);
  }

  function clearChat() {
    window.clearTimeout(replyTimerRef.current);
    setIsTyping(false);
    setMessage("");
    setMessages([
      createMessage(
        "assistant",
        role
          ? roleGreetings[role]
          : "Hi, I'm AgroBridge Assistant. Choose a role below and I'll point you to the right marketplace features.",
      ),
    ]);
  }

  function sendMessage(event, suggestedMessage) {
    if (event) event.preventDefault();
    const text = (suggestedMessage ?? message).trim();
    if (!text || !role || isTyping) return;

    setMessages((currentMessages) => [
      ...currentMessages,
      createMessage("user", text),
    ]);
    setMessage("");
    setIsTyping(true);
    window.clearTimeout(replyTimerRef.current);
    replyTimerRef.current = window.setTimeout(() => {
      setMessages((currentMessages) => [
        ...currentMessages,
        createMessage("assistant", getResponse(text, role)),
      ]);
      setIsTyping(false);
    }, 420);
  }

  return (
    <div className="assistant-widget">
      {isOpen && (
        <section
          className="assistant-panel"
          aria-label="AgroBridge Assistant chat"
          aria-modal="false"
          role="dialog"
        >
          <header className="assistant-header">
            <span className="assistant-brand-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 20v-8m0 0c0-4-2.5-6-7-6 0 4.5 2 7 7 7m0-1c0-4 2.5-6 7-6 0 4.5-2 7-7 7"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div className="assistant-header-copy">
              <strong>AgroBridge Assistant</strong>
              <span><i /> Rule-based demo assistant</span>
            </div>
            <button
              className="assistant-icon-button"
              type="button"
              onClick={clearChat}
              aria-label="Clear chat"
              title="Clear chat"
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M4 6h12M8 6V4h4v2m2 0-.7 10H6.7L6 6m2.5 3v4m3-4v4"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <button
              className="assistant-icon-button"
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
              title="Close chat"
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="m5 5 10 10M15 5 5 15"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </header>

          <div className="assistant-role-bar">
            <span>Helping as</span>
            <div className="assistant-role-options" role="group" aria-label="Choose assistant role">
              <button
                className={role === "farmer" ? "selected" : ""}
                type="button"
                onClick={() => chooseRole("farmer")}
                aria-pressed={role === "farmer"}
              >
                Farmer
              </button>
              <button
                className={role === "buyer" ? "selected" : ""}
                type="button"
                onClick={() => chooseRole("buyer")}
                aria-pressed={role === "buyer"}
              >
                Buyer
              </button>
            </div>
          </div>

          <div className="assistant-messages" role="log" aria-live="polite">
            {messages.map((item) => (
              <div
                className={`assistant-message-row ${item.sender}`}
                key={item.id}
              >
                {item.sender === "assistant" && (
                  <span className="assistant-message-avatar" aria-hidden="true">A</span>
                )}
                <p className="assistant-bubble">{item.text}</p>
              </div>
            ))}
            {isTyping && (
              <div className="assistant-message-row assistant">
                <span className="assistant-message-avatar" aria-hidden="true">A</span>
                <div className="assistant-bubble assistant-typing" aria-label="Assistant is typing">
                  <i /><i /><i />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {role ? (
            <div className="assistant-suggestions" aria-label="Suggested questions">
              <span>Try asking</span>
              <div>
                {suggestedQuestions[role].map((question) => (
                  <button
                    key={question}
                    disabled={isTyping}
                    onClick={() => sendMessage(null, question)}
                    type="button"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="assistant-role-prompt">
              <span>How can I help you today?</span>
              <div>
                <button type="button" onClick={() => chooseRole("farmer")}>
                  I am a Farmer
                </button>
                <button type="button" onClick={() => chooseRole("buyer")}>
                  I am a Buyer
                </button>
              </div>
            </div>
          )}

          <form className="assistant-composer" onSubmit={sendMessage}>
            <label className="visually-hidden" htmlFor="assistant-message">
              Type your question
            </label>
            <input
              id="assistant-message"
              ref={inputRef}
              autoComplete="off"
              maxLength={500}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={role ? "Ask about AgroBridge..." : "Choose a role to begin"}
              value={message}
              disabled={!role || isTyping}
            />
            <button
              type="submit"
              disabled={!role || isTyping || !message.trim()}
              aria-label="Send message"
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M3 10h13m-5-5 5 5-5 5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </form>
          <p className="assistant-disclaimer">
            Predefined answers only. This is not a live AI service.
          </p>
        </section>
      )}

      <button
        className={`assistant-launcher ${isOpen ? "open" : ""}`}
        type="button"
        aria-label={isOpen ? "Close AgroBridge Assistant" : "Open AgroBridge Assistant"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="m6 6 12 12M18 6 6 18"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5c-1.3 0-2.5-.3-3.5-.9L4 20l1.4-4.1A7.5 7.5 0 1 1 20 11.5Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M8.5 11.5h.01m3.49 0h.01m3.49 0h.01"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        )}
        {!isOpen && <span className="assistant-launcher-label">Ask AgroBridge</span>}
      </button>
    </div>
  );
}

export default AgroBridgeAssistant;
