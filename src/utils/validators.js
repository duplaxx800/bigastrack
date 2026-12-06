export const toInt = (value) => (value === '' || value === null || value === undefined ? NaN : Number(value))

export const isPositiveInt = (value) => Number.isInteger(value) && value > 0

export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export const hasErrors = (errors) => Object.keys(errors).length > 0
