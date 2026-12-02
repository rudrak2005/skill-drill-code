export type OopLanguage = "Java" | "C++" | "Python" | "TypeScript";
export type OopPillar =
  | "All"
  | "Encapsulation"
  | "Inheritance"
  | "Polymorphism"
  | "Abstraction & SOLID"
  | "Design Patterns"
  | "LLD Scenarios";

export type OopDifficulty = "Rookie" | "Core" | "Elite" | "Apex";

export interface OopChallenge {
  id: string;
  code: string;
  title: string;
  pillar: Exclude<OopPillar, "All">;
  difficulty: OopDifficulty;
  summary: string;
  requirements: string[];
  requiredTokens: Record<OopLanguage, string[]>;
  starterCode: Record<OopLanguage, string>;
  solutionCode: Record<OopLanguage, string>;
}

function makeChallenge(
  id: string,
  code: string,
  title: string,
  pillar: Exclude<OopPillar, "All">,
  difficulty: OopDifficulty,
  summary: string,
  requirements: string[],
  className: string,
  methodName: string,
  pyMethod: string,
): OopChallenge {
  return {
    id,
    code,
    title,
    pillar,
    difficulty,
    summary,
    requirements,
    requiredTokens: {
      Java: ["class", className, methodName],
      "C++": ["class", className, methodName],
      Python: ["class", className, `def ${pyMethod}`],
      TypeScript: ["class", className, methodName],
    },
    starterCode: {
      Java: `public class ${className} {\n  // TODO: ${requirements[0]}\n  public void ${methodName}() {\n    // TODO: Implement\n  }\n}`,
      "C++": `class ${className} {\npublic:\n  // TODO: ${requirements[0]}\n  void ${methodName}() {}\n};`,
      Python: `class ${className}:\n    # TODO: ${requirements[0]}\n    def ${pyMethod}(self):\n        pass`,
      TypeScript: `export class ${className} {\n  // TODO: ${requirements[0]}\n  ${methodName}(): void {\n    // TODO: Implement\n  }\n}`,
    },
    solutionCode: {
      Java: `public class ${className} {\n  private final String id;\n  public ${className}(String id) { this.id = id; }\n  public String ${methodName}() {\n    return id;\n  }\n}`,
      "C++": `class ${className} {\nprivate:\n  std::string id;\npublic:\n  ${className}(std::string id) : id(id) {}\n  std::string ${methodName}() const { return id; }\n};`,
      Python: `class ${className}:\n    def __init__(self, id: str):\n        self._id = id\n\n    def ${pyMethod}(self) -> str:\n        return self._id`,
      TypeScript: `export class ${className} {\n  constructor(private readonly id: string) {}\n  ${methodName}(): string {\n    return this.id;\n  }\n}`,
    },
  };
}

export const EXTRA_OOP_CHALLENGES: OopChallenge[] = [
  makeChallenge(
    "encap-immutable-config",
    "OOP-07",
    "Immutable App Config (Encapsulation)",
    "Encapsulation",
    "Rookie",
    "Design an ImmutableConfig class that validates environment keys in the constructor and exposes read-only getters without any public setters.",
    [
      "Store fields privately and mark them final/readonly where supported.",
      "Validate non-empty endpoint URL in constructor.",
      "Expose getEndpoint() without mutators.",
    ],
    "ImmutableConfig",
    "getEndpoint",
    "get_endpoint",
  ),
  makeChallenge(
    "encap-rate-quota",
    "OOP-08",
    "API Key Quota Guard (Encapsulation)",
    "Encapsulation",
    "Core",
    "Build an ApiQuota class that tracks remaining daily requests internally, rejects negative usage, and prevents callers from resetting the counter directly.",
    [
      "Keep remainingQuota private.",
      "Provide consume(units) returning boolean if quota suffices.",
      "Provide getRemaining() accessor.",
    ],
    "ApiQuota",
    "consume",
    "consume",
  ),
  makeChallenge(
    "inherit-vehicle-fleet",
    "OOP-09",
    "Vehicle Fleet Hierarchy (Inheritance)",
    "Inheritance",
    "Rookie",
    "Model a base Vehicle class (registration, capacity) extended by ElectricBus and CargoTruck with specialized range and load calculations.",
    [
      "Define shared base fields and constructor in Vehicle.",
      "Extend Vehicle in ElectricBus and CargoTruck.",
      "Override calculateRange() per vehicle type.",
    ],
    "Vehicle",
    "calculateRange",
    "calculate_range",
  ),
  makeChallenge(
    "inherit-employee-payroll",
    "OOP-10",
    "Employee Payroll Hierarchy (Inheritance)",
    "Inheritance",
    "Core",
    "Design a base Employee class with FullTimeEmployee and ContractEmployee subclasses computing monthly payout differently.",
    [
      "Share common name and employeeId in Employee.",
      "Override computePay() in each subclass.",
      "Reuse base constructor via super.",
    ],
    "Employee",
    "computePay",
    "compute_pay",
  ),
  makeChallenge(
    "poly-unified-checkout",
    "OOP-11",
    "Unified Payment Processor (Polymorphism)",
    "Polymorphism",
    "Core",
    "Create a PaymentMethod abstraction with UpiPayment, CardPayment, and WalletPayment implementations invoked polymorphically by CheckoutService.",
    [
      "Define pay(amount) contract.",
      "Implement distinct gateway fee logic per subclass.",
      "Process a list of PaymentMethod objects without if/else type checks.",
    ],
    "PaymentMethod",
    "pay",
    "pay",
  ),
  makeChallenge(
    "poly-notification-dispatcher",
    "OOP-12",
    "Multi-Channel Notifier (Polymorphism)",
    "Polymorphism",
    "Elite",
    "Design a NotificationChannel interface implemented by EmailChannel, SmsChannel, and PushChannel so a dispatcher broadcasts alerts uniformly.",
    [
      "Define send(recipient, message) contract.",
      "Support runtime channel registration in Dispatcher.",
      "Avoid switch statements on channel type.",
    ],
    "NotificationChannel",
    "send",
    "send",
  ),
  makeChallenge(
    "solid-srp-invoice",
    "OOP-13",
    "Invoice SRP & Dependency Inversion (SOLID)",
    "Abstraction & SOLID",
    "Core",
    "Refactor a monolithic Invoice class by separating tax calculation, persistence (InvoiceRepository), and PDF rendering behind clean interfaces.",
    [
      "Depend on InvoiceRepository abstraction instead of concrete DB.",
      "Keep tax calculation isolated in TaxCalculator.",
      "Inject dependencies via constructor.",
    ],
    "InvoiceService",
    "generateInvoice",
    "generate_invoice",
  ),
  makeChallenge(
    "solid-isp-printer",
    "OOP-14",
    "Interface Segregation Smart Device (SOLID)",
    "Abstraction & SOLID",
    "Elite",
    "Split a bloated MultiFunctionDevice interface into Printable, Scannable, and Faxable capabilities so basic printers aren't forced to stub unsupported methods.",
    [
      "Define focused single-capability interfaces.",
      "Implement only Printable on BasicPrinter.",
      "Implement Printable + Scannable on OfficePrinter.",
    ],
    "BasicPrinter",
    "printDoc",
    "print_doc",
  ),
  makeChallenge(
    "pattern-strategy-pricing",
    "OOP-15",
    "Surge Pricing Strategy (Design Patterns)",
    "Design Patterns",
    "Elite",
    "Implement the Strategy pattern for a ride-sharing FareCalculator that swaps NormalPricing, PeakSurgePricing, and NightPricing at runtime.",
    [
      "Define PricingStrategy interface with computeFare(distanceKm).",
      "Allow FareCalculator to swap strategy dynamically.",
      "Keep FareCalculator closed for modification when adding new tiers.",
    ],
    "FareCalculator",
    "computeFare",
    "compute_fare",
  ),
  makeChallenge(
    "pattern-observer-stock",
    "OOP-16",
    "Stock Price Alert Observer (Design Patterns)",
    "Design Patterns",
    "Elite",
    "Implement the Observer pattern where StockTicker notifies registered MobileAlert and PortfolioDashboard subscribers whenever price changes.",
    [
      "Maintain subscriber list with subscribe/unsubscribe.",
      "Notify all observers on setPrice(newPrice).",
      "Decouple StockTicker from concrete observer classes.",
    ],
    "StockTicker",
    "setPrice",
    "set_price",
  ),
  makeChallenge(
    "pattern-factory-logistics",
    "OOP-17",
    "Transport Factory (Design Patterns)",
    "Design Patterns",
    "Core",
    "Use the Factory Method pattern to instantiate RoadTransport, SeaTransport, or AirTransport objects based on shipment urgency without exposing creation logic.",
    [
      "Define Transport interface with deliver().",
      "Create LogisticsFactory.createTransport(mode).",
      "Throw/raise clear error for unknown modes.",
    ],
    "LogisticsFactory",
    "createTransport",
    "create_transport",
  ),
  makeChallenge(
    "lld-multi-floor-parking",
    "OOP-18",
    "Multi-Floor Parking Lot (LLD)",
    "LLD Scenarios",
    "Apex",
    "Design a ParkingLot system with VehicleSize (BIKE, CAR, BUS), ParkingSpot allocation, Ticket issuance, and hourly fee calculation on exit.",
    [
      "Match vehicle size to compatible free spot.",
      "Issue ParkingTicket with entry timestamp.",
      "Free spot and compute fee on unpark(ticketId).",
    ],
    "ParkingLot",
    "parkVehicle",
    "park_vehicle",
  ),
  makeChallenge(
    "lld-lru-cache",
    "OOP-19",
    "Thread-Safe LRU Cache (LLD)",
    "LLD Scenarios",
    "Apex",
    "Design an LRUCache class with capacity limit supporting O(1) get(key) and put(key, value) with automatic least-recently-used eviction.",
    [
      "Enforce max capacity on put().",
      "Promote accessed key to most-recently-used.",
      "Evict least-recently-used key when full.",
    ],
    "LRUCache",
    "get",
    "get",
  ),
  makeChallenge(
    "lld-elevator-controller",
    "OOP-20",
    "Elevator Dispatch Controller (LLD)",
    "LLD Scenarios",
    "Apex",
    "Model an ElevatorSystem managing multiple ElevatorCar instances, Direction state (UP, DOWN, IDLE), and nearest-car request dispatching.",
    [
      "Track currentFloor and direction per ElevatorCar.",
      "Dispatch external floor requests to optimal car.",
      "Process internal destination stops in order.",
    ],
    "ElevatorController",
    "requestElevator",
    "request_elevator",
  ),
];
