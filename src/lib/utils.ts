import moment from "moment";

export { cn } from "cn";

export function formatDate(value: string, pattern: string): string {
	return moment(value).format(pattern);
}

export function toIsoTimestamp(value: string): string {
	const parsed = moment(value, moment.ISO_8601, true);
	if (!parsed.isValid()) throw new Error("Enter a valid date and time.");
	return parsed.toISOString();
}

export function currentTimestamp(): string {
	return new Date(Date.now()).toISOString();
}
