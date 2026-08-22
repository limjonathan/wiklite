export class WikliteError extends Error {
	constructor(message: string, options?: { cause?: unknown }) {
		super(message, options)
		this.name = new.target.name
	}
}

export class ConfigValidationError extends WikliteError {}

export class NotePathError extends WikliteError {}

export class NoteParseError extends WikliteError {}
