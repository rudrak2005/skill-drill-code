"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "../../components/ui/icons";
import {
  ChallengeLibraryBoard,
  type LibraryChallengeItem,
} from "../../components/practice/challenge-library-board";
import { ProblemStatementRenderer } from "../problems/[slug]/problem-statement-renderer";
import { EXTRA_OOP_CHALLENGES } from "./oop-challenges-extra";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface SolutionRequestState {
  requested: boolean;
  unlocked: boolean;
  requestedAt: string | null;
  unlockAt: string | null;
  remainingMs: number;
  aiExplanation: string | null;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  return `${hrs}h ${String(mins).padStart(2, "0")}m`;
}

type OopLanguage = "Java" | "C++" | "Python" | "TypeScript";
type OopPillar =
  | "All"
  | "Encapsulation"
  | "Inheritance"
  | "Polymorphism"
  | "Abstraction & SOLID"
  | "Design Patterns"
  | "LLD Scenarios";

type OopDifficulty = "Rookie" | "Core" | "Elite" | "Apex";

interface OopChallenge {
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

const OOP_CHALLENGES: OopChallenge[] = [
  {
    id: "encap-bank-vault",
    code: "OOP-01",
    title: "Bank Account Vault (Encapsulation)",
    pillar: "Encapsulation",
    difficulty: "Rookie",
    summary:
      "Design a BankAccount class that protects its balance from direct mutation and enforces non-negative deposits and overdraft checks.",
    requirements: [
      "Keep balance private so external callers cannot set it directly.",
      "Expose deposit(amount) and withdraw(amount) methods with validation.",
      "Provide a read-only getBalance() accessor.",
    ],
    requiredTokens: {
      Java: ["private", "class", "deposit", "withdraw", "getBalance"],
      "C++": ["private:", "class", "deposit", "withdraw", "getBalance"],
      Python: ["class", "__balance", "def deposit", "def withdraw", "def get_balance"],
      TypeScript: ["private", "class", "deposit", "withdraw", "getBalance"],
    },
    starterCode: {
      Java: `public class BankAccount {
  // TODO: Add private balance field

  public BankAccount(double initialBalance) {
    // TODO: Initialize safely
  }

  public void deposit(double amount) {
    // TODO: Validate amount > 0
  }

  public boolean withdraw(double amount) {
    // TODO: Reject if amount > balance
    return false;
  }

  public double getBalance() {
    return 0;
  }
}`,
      "C++": `class BankAccount {
private:
  // TODO: Add private balance

public:
  BankAccount(double initialBalance) {}
  void deposit(double amount) {}
  bool withdraw(double amount) { return false; }
  double getBalance() const { return 0; }
};`,
      Python: `class BankAccount:
    def __init__(self, initial_balance: float):
        # TODO: Store private __balance
        pass

    def deposit(self, amount: float) -> None:
        pass

    def withdraw(self, amount: float) -> bool:
        return False

    def get_balance(self) -> float:
        return 0.0`,
      TypeScript: `export class BankAccount {
  // TODO: Add private balance

  constructor(initialBalance: number) {}

  deposit(amount: number): void {}

  withdraw(amount: number): boolean {
    return false;
  }

  getBalance(): number {
    return 0;
  }
}`,
    },
    solutionCode: {
      Java: `public class BankAccount {
  private double balance;

  public BankAccount(double initialBalance) {
    this.balance = Math.max(0, initialBalance);
  }

  public void deposit(double amount) {
    if (amount <= 0) throw new IllegalArgumentException("Amount must be positive");
    this.balance += amount;
  }

  public boolean withdraw(double amount) {
    if (amount <= 0 || amount > this.balance) return false;
    this.balance -= amount;
    return true;
  }

  public double getBalance() {
    return this.balance;
  }
}`,
      "C++": `class BankAccount {
private:
  double balance;

public:
  BankAccount(double initialBalance) : balance(initialBalance > 0 ? initialBalance : 0) {}

  void deposit(double amount) {
    if (amount > 0) balance += amount;
  }

  bool withdraw(double amount) {
    if (amount <= 0 || amount > balance) return false;
    balance -= amount;
    return true;
  }

  double getBalance() const {
    return balance;
  }
};`,
      Python: `class BankAccount:
    def __init__(self, initial_balance: float):
        self.__balance = max(0.0, initial_balance)

    def deposit(self, amount: float) -> None:
        if amount <= 0:
            raise ValueError("Deposit must be positive")
        self.__balance += amount

    def withdraw(self, amount: float) -> bool:
        if amount <= 0 or amount > self.__balance:
            return False
        self.__balance -= amount
        return True

    def get_balance(self) -> float:
        return self.__balance`,
      TypeScript: `export class BankAccount {
  private balance: number;

  constructor(initialBalance: number) {
    this.balance = Math.max(0, initialBalance);
  }

  deposit(amount: number): void {
    if (amount <= 0) throw new Error("Amount must be positive");
    this.balance += amount;
  }

  withdraw(amount: number): boolean {
    if (amount <= 0 || amount > this.balance) return false;
    this.balance -= amount;
    return true;
  }

  getBalance(): number {
    return this.balance;
  }
}`,
    },
  },
  {
    id: "poly-payment-gateway",
    code: "OOP-02",
    title: "Multi-Channel Payment Processor (Polymorphism)",
    pillar: "Polymorphism",
    difficulty: "Core",
    summary:
      "Model a unified PaymentMethod interface implemented by CardPayment and UpiPayment so CheckoutService processes any payment polymorphically.",
    requirements: [
      "Define a PaymentMethod abstraction with pay(amount).",
      "Implement CardPayment and UpiPayment subclasses/implementations.",
      "CheckoutService must depend only on PaymentMethod, not concrete classes.",
    ],
    requiredTokens: {
      Java: ["interface", "implements", "pay", "class"],
      "C++": ["virtual", "override", "class", "pay"],
      Python: ["ABC", "abstractmethod", "def pay", "class"],
      TypeScript: ["interface", "implements", "pay", "class"],
    },
    starterCode: {
      Java: `interface PaymentMethod {
  boolean pay(double amount);
}

// TODO: Implement CardPayment and UpiPayment`,
      "C++": `class PaymentMethod {
public:
  virtual bool pay(double amount) = 0;
  virtual ~PaymentMethod() = default;
};

// TODO: Implement CardPayment and UpiPayment`,
      Python: `from abc import ABC, abstractmethod

class PaymentMethod(ABC):
    @abstractmethod
    def pay(self, amount: float) -> bool:
        pass

# TODO: Implement CardPayment and UpiPayment`,
      TypeScript: `export interface PaymentMethod {
  pay(amount: number): boolean;
}

// TODO: Implement CardPayment and UpiPayment`,
    },
    solutionCode: {
      Java: `interface PaymentMethod {
  boolean pay(double amount);
}

class CardPayment implements PaymentMethod {
  public boolean pay(double amount) {
    return amount > 0;
  }
}

class UpiPayment implements PaymentMethod {
  public boolean pay(double amount) {
    return amount > 0 && amount <= 100000;
  }
}

class CheckoutService {
  public boolean process(PaymentMethod method, double amount) {
    return method.pay(amount);
  }
}`,
      "C++": `class PaymentMethod {
public:
  virtual bool pay(double amount) = 0;
  virtual ~PaymentMethod() = default;
};

class CardPayment : public PaymentMethod {
public:
  bool pay(double amount) override { return amount > 0; }
};

class UpiPayment : public PaymentMethod {
public:
  bool pay(double amount) override { return amount > 0 && amount <= 100000; }
};`,
      Python: `from abc import ABC, abstractmethod

class PaymentMethod(ABC):
    @abstractmethod
    def pay(self, amount: float) -> bool:
        pass

class CardPayment(PaymentMethod):
    def pay(self, amount: float) -> bool:
        return amount > 0

class UpiPayment(PaymentMethod):
    def pay(self, amount: float) -> bool:
        return 0 < amount <= 100000`,
      TypeScript: `export interface PaymentMethod {
  pay(amount: number): boolean;
}

export class CardPayment implements PaymentMethod {
  pay(amount: number): boolean {
    return amount > 0;
  }
}

export class UpiPayment implements PaymentMethod {
  pay(amount: number): boolean {
    return amount > 0 && amount <= 100000;
  }
}`,
    },
  },
  {
    id: "inherit-notification",
    code: "OOP-03",
    title: "Notification Hierarchy & Composition (Inheritance)",
    pillar: "Inheritance",
    difficulty: "Core",
    summary:
      "Build a base Notification class with shared recipient & timestamp metadata, extended by EmailNotification and SmsNotification.",
    requirements: [
      "Base class stores protected recipient and createdAt fields.",
      "Subclasses override send() while reusing base constructor logic.",
      "Format output cleanly per channel.",
    ],
    requiredTokens: {
      Java: ["extends", "super", "protected", "send"],
      "C++": ["protected:", "virtual", "override", "send"],
      Python: ["super()", "def send", "class"],
      TypeScript: ["extends", "super", "protected", "send"],
    },
    starterCode: {
      Java: `abstract class Notification {
  protected final String recipient;

  protected Notification(String recipient) {
    this.recipient = recipient;
  }

  public abstract String send(String message);
}`,
      "C++": `#include <string>
class Notification {
protected:
  std::string recipient;
public:
  explicit Notification(std::string r) : recipient(std::move(r)) {}
  virtual std::string send(const std::string& msg) = 0;
  virtual ~Notification() = default;
};`,
      Python: `class Notification:
    def __init__(self, recipient: str):
        self.recipient = recipient

    def send(self, message: str) -> str:
        raise NotImplementedError`,
      TypeScript: `export abstract class Notification {
  protected constructor(protected readonly recipient: string) {}
  abstract send(message: string): string;
}`,
    },
    solutionCode: {
      Java: `abstract class Notification {
  protected final String recipient;

  protected Notification(String recipient) {
    this.recipient = recipient;
  }

  public abstract String send(String message);
}

class EmailNotification extends Notification {
  public EmailNotification(String recipient) {
    super(recipient);
  }

  @Override
  public String send(String message) {
    return "Email to " + recipient + ": " + message;
  }
}`,
      "C++": `#include <string>
class Notification {
protected:
  std::string recipient;
public:
  explicit Notification(std::string r) : recipient(std::move(r)) {}
  virtual std::string send(const std::string& msg) = 0;
  virtual ~Notification() = default;
};

class EmailNotification : public Notification {
public:
  using Notification::Notification;
  std::string send(const std::string& msg) override {
    return "Email to " + recipient + ": " + msg;
  }
};`,
      Python: `class Notification:
    def __init__(self, recipient: str):
        self.recipient = recipient

    def send(self, message: str) -> str:
        raise NotImplementedError

class EmailNotification(Notification):
    def __init__(self, recipient: str):
        super().__init__(recipient)

    def send(self, message: str) -> str:
        return f"Email to {self.recipient}: {message}"`,
      TypeScript: `export abstract class Notification {
  protected constructor(protected readonly recipient: string) {}
  abstract send(message: string): string;
}

export class EmailNotification extends Notification {
  constructor(recipient: string) {
    super(recipient);
  }

  send(message: string): string {
    return \`Email to \${this.recipient}: \${message}\`;
  }
}`,
    },
  },
  {
    id: "solid-discount-engine",
    code: "OOP-04",
    title: "Open-Closed Discount Engine (Abstraction & SOLID)",
    pillar: "Abstraction & SOLID",
    difficulty: "Elite",
    summary:
      "Refactor a rigid if/else discount calculator to satisfy the Open-Closed Principle (OCP) using pluggable DiscountPolicy strategies.",
    requirements: [
      "Create a DiscountPolicy interface with apply(price).",
      "Implement SeasonalDiscount and LoyaltyDiscount without modifying PriceCalculator.",
      "Inject DiscountPolicy via constructor or method parameter.",
    ],
    requiredTokens: {
      Java: ["interface", "implements", "apply", "PriceCalculator"],
      "C++": ["virtual", "apply", "PriceCalculator", "override"],
      Python: ["ABC", "abstractmethod", "apply", "PriceCalculator"],
      TypeScript: ["interface", "implements", "apply", "PriceCalculator"],
    },
    starterCode: {
      Java: `interface DiscountPolicy {
  double apply(double price);
}

class PriceCalculator {
  // TODO: Compute final price using injected DiscountPolicy
}`,
      "C++": `class DiscountPolicy {
public:
  virtual double apply(double price) const = 0;
  virtual ~DiscountPolicy() = default;
};

class PriceCalculator {};`,
      Python: `from abc import ABC, abstractmethod

class DiscountPolicy(ABC):
    @abstractmethod
    def apply(self, price: float) -> float:
        pass

class PriceCalculator:
    pass`,
      TypeScript: `export interface DiscountPolicy {
  apply(price: number): number;
}

export class PriceCalculator {}`,
    },
    solutionCode: {
      Java: `interface DiscountPolicy {
  double apply(double price);
}

class LoyaltyDiscount implements DiscountPolicy {
  public double apply(double price) { return price * 0.85; }
}

class PriceCalculator {
  public double finalPrice(double price, DiscountPolicy policy) {
    return policy.apply(price);
  }
}`,
      "C++": `class DiscountPolicy {
public:
  virtual double apply(double price) const = 0;
  virtual ~DiscountPolicy() = default;
};

class LoyaltyDiscount : public DiscountPolicy {
public:
  double apply(double price) const override { return price * 0.85; }
};

class PriceCalculator {
public:
  double finalPrice(double price, const DiscountPolicy& policy) const {
    return policy.apply(price);
  }
};`,
      Python: `from abc import ABC, abstractmethod

class DiscountPolicy(ABC):
    @abstractmethod
    def apply(self, price: float) -> float:
        pass

class LoyaltyDiscount(DiscountPolicy):
    def apply(self, price: float) -> float:
        return price * 0.85

class PriceCalculator:
    def final_price(self, price: float, policy: DiscountPolicy) -> float:
        return policy.apply(price)`,
      TypeScript: `export interface DiscountPolicy {
  apply(price: number): number;
}

export class LoyaltyDiscount implements DiscountPolicy {
  apply(price: number): number {
    return price * 0.85;
  }
}

export class PriceCalculator {
  finalPrice(price: number, policy: DiscountPolicy): number {
    return policy.apply(price);
  }
}`,
    },
  },
  {
    id: "pattern-observer-events",
    code: "OOP-05",
    title: "Contest Live Leaderboard (Observer Pattern)",
    pillar: "Design Patterns",
    difficulty: "Elite",
    summary:
      "Implement the Observer pattern so ContestBroker notifies subscribed LeaderboardView and AnalyticsLogger listeners whenever a submission is graded.",
    requirements: [
      "Define an Observer/Subscriber contract with update(event).",
      "Support subscribe() and unsubscribe() on ContestBroker.",
      "Broadcast submission events to all active subscribers.",
    ],
    requiredTokens: {
      Java: ["interface", "subscribe", "notify", "update"],
      "C++": ["virtual", "subscribe", "notify", "update"],
      Python: ["subscribe", "notify", "update", "class"],
      TypeScript: ["interface", "subscribe", "notify", "update"],
    },
    starterCode: {
      Java: `interface ContestObserver {
  void update(String event);
}

class ContestBroker {
  // TODO: Maintain subscribers list + subscribe/notify
}`,
      "C++": `#include <string>
class ContestObserver {
public:
  virtual void update(const std::string& event) = 0;
  virtual ~ContestObserver() = default;
};`,
      Python: `class ContestBroker:
    def __init__(self):
        self.subscribers = []`,
      TypeScript: `export interface ContestObserver {
  update(event: string): void;
}

export class ContestBroker {}`,
    },
    solutionCode: {
      Java: `import java.util.*;

interface ContestObserver {
  void update(String event);
}

class ContestBroker {
  private final List<ContestObserver> subscribers = new ArrayList<>();

  public void subscribe(ContestObserver observer) {
    subscribers.add(observer);
  }

  public void notifyAllObservers(String event) {
    for (ContestObserver obs : subscribers) obs.update(event);
  }
}`,
      "C++": `#include <string>
#include <vector>

class ContestObserver {
public:
  virtual void update(const std::string& event) = 0;
  virtual ~ContestObserver() = default;
};

class ContestBroker {
  std::vector<ContestObserver*> subscribers;
public:
  void subscribe(ContestObserver* obs) { subscribers.push_back(obs); }
  void notify(const std::string& event) {
    for (auto* obs : subscribers) obs->update(event);
  }
};`,
      Python: `class ContestBroker:
    def __init__(self):
        self._subscribers = []

    def subscribe(self, observer) -> None:
        self._subscribers.append(observer)

    def notify(self, event: str) -> None:
        for obs in self._subscribers:
            obs.update(event)`,
      TypeScript: `export interface ContestObserver {
  update(event: string): void;
}

export class ContestBroker {
  private subscribers = new Set<ContestObserver>();

  subscribe(observer: ContestObserver): void {
    this.subscribers.add(observer);
  }

  unsubscribe(observer: ContestObserver): void {
    this.subscribers.delete(observer);
  }

  notify(event: string): void {
    for (const obs of this.subscribers) obs.update(event);
  }
}`,
    },
  },
  {
    id: "lld-parking-lot",
    code: "OOP-06",
    title: "Modular Parking Lot System (LLD Scenario)",
    pillar: "LLD Scenarios",
    difficulty: "Apex",
    summary:
      "Design the core classes for a multi-floor ParkingLot supporting Bike, Car, and Truck spots, ticket issuance, and hourly fee calculation.",
    requirements: [
      "Separate Vehicle, ParkingSpot, Ticket, and ParkingLot responsibilities.",
      "Use an enum or hierarchy for spot sizes (COMPACT, REGULAR, LARGE).",
      "Support park(vehicle) and leave(ticketId) cleanly.",
    ],
    requiredTokens: {
      Java: ["enum", "ParkingSpot", "Ticket", "park", "leave"],
      "C++": ["enum", "ParkingSpot", "Ticket", "park", "leave"],
      Python: ["Enum", "ParkingSpot", "Ticket", "def park", "def leave"],
      TypeScript: ["enum", "ParkingSpot", "Ticket", "park", "leave"],
    },
    starterCode: {
      Java: `enum SpotSize { COMPACT, REGULAR, LARGE }

class ParkingSpot {
  // TODO: spotId, size, occupied flag
}

class Ticket {
  // TODO: ticketId, spotId, entryTimeMs
}

class ParkingLot {
  // TODO: park() and leave()
}`,
      "C++": `enum class SpotSize { COMPACT, REGULAR, LARGE };

class ParkingSpot {};
class Ticket {};
class ParkingLot {};`,
      Python: `from enum import Enum

class SpotSize(Enum):
    COMPACT = "COMPACT"
    REGULAR = "REGULAR"
    LARGE = "LARGE"

class ParkingSpot:
    pass

class Ticket:
    pass

class ParkingLot:
    def park(self, vehicle_size: SpotSize):
        pass

    def leave(self, ticket_id: str) -> float:
        return 0.0`,
      TypeScript: `export enum SpotSize {
  COMPACT = "COMPACT",
  REGULAR = "REGULAR",
  LARGE = "LARGE",
}

export class ParkingSpot {}
export class Ticket {}
export class ParkingLot {
  park(size: SpotSize) {}
  leave(ticketId: string): number { return 0; }
}`,
    },
    solutionCode: {
      Java: `import java.util.*;

enum SpotSize { COMPACT, REGULAR, LARGE }

class ParkingSpot {
  final String id;
  final SpotSize size;
  boolean occupied = false;
  ParkingSpot(String id, SpotSize size) { this.id = id; this.size = size; }
}

class Ticket {
  final String id;
  final ParkingSpot spot;
  final long entryMs = System.currentTimeMillis();
  Ticket(String id, ParkingSpot spot) { this.id = id; this.spot = spot; }
}

class ParkingLot {
  private final List<ParkingSpot> spots = new ArrayList<>();
  private final Map<String, Ticket> active = new HashMap<>();

  public Ticket park(SpotSize needed) {
    for (ParkingSpot s : spots) {
      if (!s.occupied && s.size == needed) {
        s.occupied = true;
        Ticket t = new Ticket(UUID.randomUUID().toString(), s);
        active.put(t.id, t);
        return t;
      }
    }
    return null;
  }

  public double leave(String ticketId) {
    Ticket t = active.remove(ticketId);
    if (t == null) return 0;
    t.spot.occupied = false;
    long hours = Math.max(1, (System.currentTimeMillis() - t.entryMs) / 3600000);
    return hours * 5.0;
  }
}`,
      "C++": `#include <string>
#include <unordered_map>
#include <vector>

enum class SpotSize { COMPACT, REGULAR, LARGE };

struct ParkingSpot {
  std::string id;
  SpotSize size;
  bool occupied = false;
};

struct Ticket {
  std::string id;
  ParkingSpot* spot;
};

class ParkingLot {
  std::vector<ParkingSpot> spots;
  std::unordered_map<std::string, Ticket> active;
public:
  Ticket* park(SpotSize needed) {
    for (auto& s : spots) {
      if (!s.occupied && s.size == needed) {
        s.occupied = true;
        active[s.id] = Ticket{s.id, &s};
        return &active[s.id];
      }
    }
    return nullptr;
  }
  double leave(const std::string& ticketId) {
    auto it = active.find(ticketId);
    if (it == active.end()) return 0.0;
    it->second.spot->occupied = false;
    active.erase(it);
    return 5.0;
  }
};`,
      Python: `from enum import Enum
import time, uuid

class SpotSize(Enum):
    COMPACT = "COMPACT"
    REGULAR = "REGULAR"
    LARGE = "LARGE"

class ParkingSpot:
    def __init__(self, spot_id: str, size: SpotSize):
        self.spot_id = spot_id
        self.size = size
        self.occupied = False

class Ticket:
    def __init__(self, spot: ParkingSpot):
        self.id = str(uuid.uuid4())
        self.spot = spot
        self.entry_at = time.time()

class ParkingLot:
    def __init__(self, spots: list[ParkingSpot]):
        self.spots = spots
        self.active: dict[str, Ticket] = {}

    def park(self, size: SpotSize) -> Ticket | None:
        for s in self.spots:
            if not s.occupied and s.size == size:
                s.occupied = True
                t = Ticket(s)
                self.active[t.id] = t
                return t
        return None

    def leave(self, ticket_id: str) -> float:
        t = self.active.pop(ticket_id, None)
        if not t:
            return 0.0
        t.spot.occupied = False
        return 5.0`,
      TypeScript: `export enum SpotSize {
  COMPACT = "COMPACT",
  REGULAR = "REGULAR",
  LARGE = "LARGE",
}

export class ParkingSpot {
  occupied = false;
  constructor(public readonly id: string, public readonly size: SpotSize) {}
}

export class Ticket {
  public readonly entryAt = Date.now();
  constructor(public readonly id: string, public readonly spot: ParkingSpot) {}
}

export class ParkingLot {
  private active = new Map<string, Ticket>();
  constructor(private spots: ParkingSpot[]) {}

  park(size: SpotSize): Ticket | null {
    const spot = this.spots.find((s) => !s.occupied && s.size === size);
    if (!spot) return null;
    spot.occupied = true;
    const ticket = new Ticket(\`T-\${Date.now()}\`, spot);
    this.active.set(ticket.id, ticket);
    return ticket;
  }

  leave(ticketId: string): number {
    const ticket = this.active.get(ticketId);
    if (!ticket) return 0;
    ticket.spot.occupied = false;
    this.active.delete(ticketId);
    return 5;
  }
}`,
    },
  },
  ...EXTRA_OOP_CHALLENGES,
];

const PILLARS: OopPillar[] = [
  "All",
  "Encapsulation",
  "Inheritance",
  "Polymorphism",
  "Abstraction & SOLID",
  "Design Patterns",
  "LLD Scenarios",
];

const LANGUAGES: OopLanguage[] = ["Java", "C++", "Python", "TypeScript"];

const STORAGE_KEY = "skilldrillcode-oop-completed";

export function OopClient() {
  const [selectedPillar, setSelectedPillar] = useState<OopPillar>("All");
  const [selectedLang, setSelectedLang] = useState<OopLanguage>("Java");
  const [selectedId, setSelectedId] = useState<string>(OOP_CHALLENGES[0].id);
  const [code, setCode] = useState<string>(
    OOP_CHALLENGES[0].starterCode["Java"],
  );
  const [showSolution, setShowSolution] = useState(false);
  const [checkResult, setCheckResult] = useState<{
    passed: boolean;
    message: string;
    missing: string[];
  } | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const [viewMode, setViewMode] = useState<"library" | "workspace">("library");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");
  const [solutionRequests, setSolutionRequests] = useState<
    Record<string, SolutionRequestState>
  >({});
  const [requestingSolution, setRequestingSolution] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetch(`${API_BASE_URL}/oop/solution-requests`, {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) return;
        const raw = await res.json();
        const payload = raw?.data ?? raw;
        const list = (payload?.requests ?? []) as Array<
          SolutionRequestState & { challengeId: string; language: string }
        >;
        const map: Record<string, SolutionRequestState> = {};
        for (const item of list) {
          map[`${item.challengeId}:${item.language}`] = item;
        }
        setSolutionRequests(map);
      })
      .catch(() => {
        // Ignore guest/offline errors
      });
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCompletedIds(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const filteredChallenges = useMemo(() => {
    if (selectedPillar === "All") return OOP_CHALLENGES;
    return OOP_CHALLENGES.filter((c) => c.pillar === selectedPillar);
  }, [selectedPillar]);

  const activeChallenge = useMemo(
    () =>
      OOP_CHALLENGES.find((c) => c.id === selectedId) ?? OOP_CHALLENGES[0],
    [selectedId],
  );

  const handleSelectChallenge = (challenge: OopChallenge) => {
    setSelectedId(challenge.id);
    setCode(challenge.starterCode[selectedLang]);
    setShowSolution(false);
    setCheckResult(null);
    setRequestError(null);
  };

  const handleSelectLang = (lang: OopLanguage) => {
    setSelectedLang(lang);
    setShowSolution(false);
    setCode(activeChallenge.starterCode[lang]);
    setCheckResult(null);
    setRequestError(null);
  };

  const reqKey = `${activeChallenge.id}:${selectedLang}`;
  const currentReq = solutionRequests[reqKey];
  const unlockAtMs = currentReq?.unlockAt ? Date.parse(currentReq.unlockAt) : 0;
  const isSolutionUnlocked = Boolean(
    currentReq?.requested && (currentReq.unlocked || (unlockAtMs > 0 && nowMs >= unlockAtMs)),
  );
  const liveRemainingMs =
    currentReq?.requested && unlockAtMs > 0 ? Math.max(0, unlockAtMs - nowMs) : 0;

  const handleRequestSolution = async () => {
    if (requestingSolution) return;
    setRequestingSolution(true);
    setRequestError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/oop/solution-requests`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId: activeChallenge.id,
          language: selectedLang,
          title: activeChallenge.title,
          pillar: activeChallenge.pillar,
          difficulty: activeChallenge.difficulty,
          summary: activeChallenge.summary,
          requirements: activeChallenge.requirements,
          solutionCode: activeChallenge.solutionCode[selectedLang],
        }),
      });
      if (res.status === 401) {
        setRequestError("Please log in to request a 24-hour solution unlock with AI explanation.");
        return;
      }
      if (!res.ok) {
        throw new Error(`Failed to request solution (${res.status})`);
      }
      const raw = await res.json();
      const data = (raw?.data ?? raw) as SolutionRequestState;
      setSolutionRequests((prev) => ({ ...prev, [reqKey]: data }));
    } catch (err) {
      setRequestError(
        err instanceof Error ? err.message : "Unable to submit solution request.",
      );
    } finally {
      setRequestingSolution(false);
    }
  };

  const handleRunCheck = () => {
    const tokens = activeChallenge.requiredTokens[selectedLang];
    const missing = tokens.filter((token) => !code.includes(token));
    if (missing.length === 0) {
      setCheckResult({
        passed: true,
        message: `All ${tokens.length} core OOP structural checks passed for ${selectedLang}!`,
        missing: [],
      });
      if (!completedIds.includes(activeChallenge.id)) {
        const next = [...completedIds, activeChallenge.id];
        setCompletedIds(next);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
      }
    } else {
      setCheckResult({
        passed: false,
        message: `Missing ${missing.length} expected OOP construct(s) for ${selectedLang}.`,
        missing,
      });
      setFailedIds((prev) => new Set(prev).add(activeChallenge.id));
    }
  };

  if (viewMode === "library") {
    const libraryItems: LibraryChallengeItem[] = OOP_CHALLENGES.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      topic: c.pillar,
      difficulty: c.difficulty,
      summary: c.summary,
      solved: completedIds.includes(c.id),
      failed: !completedIds.includes(c.id) && failedIds.has(c.id),
    }));

    return (
      <div className="mx-auto w-full max-w-6xl pb-16">
        <ChallengeLibraryBoard
          trackLabel="OOP & LLD Practice"
          heading="OOP Challenge Library"
          subtitle="Master Encapsulation, Inheritance, Polymorphism, SOLID Principles, Design Patterns, and Low-Level Design scenarios."
          items={libraryItems}
          actionLabel="Solve OOP"
          onSelectChallenge={(item) => {
            const match = OOP_CHALLENGES.find((c) => c.id === item.id);
            if (match) {
              handleSelectChallenge(match);
              setViewMode("workspace");
            }
          }}
        />
      </div>
    );
  }

  const currentIdx = OOP_CHALLENGES.findIndex((c) => c.id === activeChallenge.id);
  const prevChallenge = currentIdx > 0 ? OOP_CHALLENGES[currentIdx - 1] : null;
  const nextChallenge =
    currentIdx >= 0 && currentIdx < OOP_CHALLENGES.length - 1
      ? OOP_CHALLENGES[currentIdx + 1]
      : null;
  const drawerFiltered = filteredChallenges.filter((c) => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return true;
    return `${c.code} ${c.title} ${c.pillar} ${c.difficulty}`.toLowerCase().includes(q);
  });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 pb-16">
      {/* Aligned Workspace Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("library")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:border-accent/50 hover:text-accent"
          >
            <span aria-hidden="true">←</span>
            All Challenges
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-accent/35 bg-accent-soft/50 px-3 text-xs font-semibold text-accent transition hover:bg-accent-soft"
          >
            <span aria-hidden="true">☰</span>
            OOP Challenges ({OOP_CHALLENGES.length})
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              disabled={!prevChallenge}
              onClick={() => prevChallenge && handleSelectChallenge(prevChallenge)}
              className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-muted transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              ‹ Prev
            </button>
            <button
              type="button"
              disabled={!nextChallenge}
              onClick={() => nextChallenge && handleSelectChallenge(nextChallenge)}
              className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-muted transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next ›
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-muted/60 px-3 py-1.5">
            <span className="text-xs font-medium text-muted">Solved</span>
            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
              {completedIds.length}/{OOP_CHALLENGES.length}
            </span>
          </div>
        </div>
      </div>

      {/* In-Page OOP Challenges Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close OOP challenges drawer"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/35"
          />
          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-r border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-foreground">OOP Challenges</h2>
                <p className="text-[11px] text-muted">
                  {completedIds.length} solved of {OOP_CHALLENGES.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-muted hover:text-foreground"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 border-b border-border p-3">
              <input
                type="search"
                value={drawerSearch}
                onChange={(e) => setDrawerSearch(e.target.value)}
                placeholder="Search OOP challenges..."
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-accent"
              />
              <div className="flex flex-wrap gap-1.5">
                {PILLARS.map((pillar) => (
                  <button
                    key={pillar}
                    type="button"
                    onClick={() => setSelectedPillar(pillar)}
                    className={`rounded-lg border px-2 py-0.5 text-[10px] font-medium transition ${
                      selectedPillar === pillar
                        ? "border-accent bg-accent text-white"
                        : "border-border bg-background text-muted hover:text-foreground"
                    }`}
                  >
                    {pillar}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {drawerFiltered.map((item) => {
                const active = item.id === activeChallenge.id;
                const done = completedIds.includes(item.id);
                const failed = !done && failedIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      handleSelectChallenge(item);
                      setDrawerOpen(false);
                    }}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-accent bg-accent-soft/40"
                        : done
                          ? "border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500"
                          : failed
                            ? "border-amber-500/40 bg-amber-500/5 hover:border-amber-500"
                            : "border-border bg-background hover:border-accent/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-accent">
                        {item.code} · {item.pillar}
                      </span>
                      <span className="flex items-center gap-1">
                        {done && (
                          <span className="rounded-full bg-emerald-500/20 px-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            ✓
                          </span>
                        )}
                        {failed && (
                          <span className="rounded-full bg-amber-500/25 px-1.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                            !
                          </span>
                        )}
                        <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                          {item.difficulty}
                        </span>
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-foreground">{item.title}</p>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Aligned 2-Column Workspace */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: Challenge Prompt & Requirements */}
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm lg:sticky lg:top-[92px] lg:col-span-5 lg:max-h-[calc(100vh-116px)] lg:overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-accent-soft px-2 py-0.5 font-mono text-xs font-semibold text-accent">
              {activeChallenge.code}
            </span>
            <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
              {activeChallenge.pillar}
            </span>
            <span className="inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
              {activeChallenge.difficulty}
            </span>
            {completedIds.includes(activeChallenge.id) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                ✓ Solved
              </span>
            )}
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {activeChallenge.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {activeChallenge.summary}
            </p>
          </div>

          {/* Design Requirements */}
          <div className="rounded-xl border border-border bg-surface-muted/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Class &amp; Design Requirements
            </p>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-foreground">
              {activeChallenge.requirements.map((req) => (
                <li key={req} className="flex items-start gap-2">
                  <Icon
                    name="check"
                    size={14}
                    className="mt-0.5 shrink-0 text-accent"
                  />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Right: Code Editor & Verification */}
        <section className="min-w-0 flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => handleSelectLang(lang)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    selectedLang === lang
                      ? "bg-accent text-white"
                      : "border border-border bg-surface-muted text-foreground hover:border-accent/40"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowSolution(false);
                  setCode(activeChallenge.starterCode[selectedLang]);
                  setCheckResult(null);
                }}
                className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground hover:border-accent/40"
              >
                Reset
              </button>

              {isSolutionUnlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextShow = !showSolution;
                    setShowSolution(nextShow);
                    setCode(
                      nextShow
                        ? activeChallenge.solutionCode[selectedLang]
                        : activeChallenge.starterCode[selectedLang],
                    );
                    setCheckResult(null);
                  }}
                  className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                >
                  {showSolution ? "Hide Solution" : "View Solution & AI Explain"}
                </button>
              ) : currentReq?.requested ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft/50 px-3 py-1.5 text-xs font-semibold text-accent">
                  Unlocks in {formatCountdown(liveRemainingMs)}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={requestingSolution}
                  onClick={() => void handleRequestSolution()}
                  className="rounded-lg border border-accent/30 bg-accent-soft/40 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent-soft disabled:opacity-50"
                >
                  {requestingSolution ? "Requesting..." : "Request Solution (24h)"}
                </button>
              )}
            </div>
          </div>

          {requestError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
              {requestError}
            </div>
          )}

          {currentReq?.requested && !isSolutionUnlocked && (
            <div className="rounded-xl border border-accent/25 bg-accent-soft/25 px-4 py-3 text-xs text-foreground">
              <p className="font-semibold text-accent">
                Solution &amp; AI Explanation requested — unlocks in {formatCountdown(liveRemainingMs)}
              </p>
              <p className="mt-1 text-muted">
                Keep practicing on your own! After 24 hours ({new Date(currentReq.unlockAt ?? "").toLocaleString()}), the reference solution and AI-generated design breakdown will unlock here.
              </p>
            </div>
          )}

          {showSolution && isSolutionUnlocked && currentReq?.aiExplanation && (
            <div className="rounded-xl border border-accent/30 bg-accent-soft/25 p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-accent">
                AI Solution Explanation ({selectedLang})
              </p>
              <ProblemStatementRenderer content={currentReq.aiExplanation} />
            </div>
          )}

          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            rows={18}
            aria-label="OOP code editor"
            className="w-full rounded-xl border border-border bg-background p-4 font-mono text-xs leading-6 text-foreground outline-none focus:border-accent"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Implement the required classes and methods, then submit to verify.
            </p>
            <button
              type="button"
              onClick={handleRunCheck}
              className="ml-auto rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-110"
            >
              Submit Solution
            </button>
          </div>

          {checkResult && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-xs ${
                checkResult.passed
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-800"
              }`}
            >
              <p className="font-semibold">{checkResult.message}</p>
              {checkResult.missing.length > 0 && (
                <p className="mt-1">
                  Expected keywords/methods:{" "}
                  <span className="font-mono font-semibold">
                    {checkResult.missing.join(", ")}
                  </span>
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
