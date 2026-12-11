import {GUID, select} from "aprog";

/**
 * AprogJS Constructor
 * --- SelectConstructor ---
 * Copyright (c) 2025 AlexProger.
 */
export const SelectConstructor = {
  /**
   * Створити HTMLElement
   */
  constructor() {
    const instance = Object.create(this);
    instance.class = GUID();
    return instance;
  },

  /**
   * Встановити HTMLElement
   */
  element({
    id = undefined,
    className = "",
    style = {},
    option = undefined,
    options = undefined,
    nameCallback = "onChange",
    callback = () => {},
    ...props
  } = {}) {
    return this.is = select({
      id: id || GUID(),
      class: `${this.class} aprog-select ${className}`.trim(),
      style: style,
      ...(option && {option}),
      ...(options && {options}),
      [nameCallback]: callback,
      ...props
    });
  },

  /**
   * Отримати цільовий елемент [HTMLElement]
   */
  get target() {
    return this?.is;
  }
};
