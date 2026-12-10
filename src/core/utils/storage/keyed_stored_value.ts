import { Codec, createGuardedCodec } from "@/core/utils/codec/codec";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { createSameKindGuard } from "@/core/utils/guard/same_kind_guard";

export interface KeyedStoredValueConfiguration<T> {
  readonly key: string;
  readonly defaultValue: T;
}

export interface KeyedStoredValueDependencies<T> {
  storedValueStorage: StoredValueStorage;
  codec?: Codec<T>;
}

export class KeyedStoredValue<T> implements StoredValue<T> {
  private readonly codec: Codec<T>;
  private readonly changes = new Emitter<T>();
  readonly #value: Signal<T>;

  constructor(
    private readonly configuration: KeyedStoredValueConfiguration<T>,
    private readonly dependencies: KeyedStoredValueDependencies<T>
  ) {
    const { key, defaultValue } = configuration;

    this.codec = dependencies.codec ?? createGuardedCodec(createSameKindGuard(defaultValue));
    this.#value = new Signal(this.codec.decode(dependencies.storedValueStorage.get(key)) ?? defaultValue);
  }

  public get value(): T {
    return this.#value.value;
  }

  public get changed(): Occurrence<T> {
    return this.changes;
  }

  public peek(): T {
    return this.#value.peek();
  }

  public set(value: T): void {
    if (Object.is(value, this.#value.peek())) {
      return;
    }
    this.dependencies.storedValueStorage.set(this.configuration.key, this.codec.encode(value));
    this.#value.value = value;
    this.changes.emit(value);
  }

  public update(change: (value: T) => T): void {
    const { storedValueStorage } = this.dependencies;
    const storedValue = this.codec.decode(storedValueStorage.get(this.configuration.key)) ?? this.configuration.defaultValue;

    this.#value.value = storedValue;
    this.set(change(storedValue));
  }

  public reset(): void {
    this.set(this.configuration.defaultValue);
  }
}
