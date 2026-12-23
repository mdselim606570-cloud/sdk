// Package schedules reads Khulnasoft Schedules runs.
//
// A schedule command runs once per scheduled run, and the platform passes the
// run's details to it in KHULNASOFT_SCHEDULE_* environment variables.
// MetadataFromEnv reads them into a Metadata.
package schedules
