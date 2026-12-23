package schedules_test

import (
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"github.com/khulnasoft/sdk/go/schedules"
)

var runEnv = map[string]string{
	"KHULNASOFT_SCHEDULE_ID":           "schedule-id",
	"KHULNASOFT_SCHEDULE_EXECUTION_ID": "execution-id",
	"KHULNASOFT_SCHEDULE_NAME":         "nightly",
	"KHULNASOFT_SCHEDULE_NAMESPACE":    "default",
	"KHULNASOFT_SCHEDULE_SCHEDULED_AT": "2026-09-02T12:00:00.000Z",
	"KHULNASOFT_SCHEDULE_SOURCE":       "static",
	"KHULNASOFT_SCHEDULE_EXPRESSION":   "0 12 * * *",
}

var run = schedules.Metadata{
	ScheduleID:  "schedule-id",
	ExecutionID: "execution-id",
	Name:        "nightly",
	Namespace:   "default",
	ScheduledAt: time.Date(2026, 9, 2, 12, 0, 0, 0, time.UTC),
	Source:      schedules.SourceStatic,
	Expression:  "0 12 * * *",
}

func setEnv(t *testing.T, env map[string]string) {
	t.Helper()
	for name, value := range env {
		t.Setenv(name, value)
	}
}

func TestMetadataFromEnvReadsTheProcessEnvironment(t *testing.T) {
	setEnv(t, runEnv)

	got, err := schedules.MetadataFromEnv()
	require.NoError(t, err)
	require.Equal(t, run, got)
}

func TestClientSettingsAloneAreNotARun(t *testing.T) {
	// Schedule client settings share the prefix and outlive a run.
	t.Setenv("KHULNASOFT_SCHEDULE_EXECUTION_ID", "")
	t.Setenv("KHULNASOFT_SCHEDULE_BASE_URL", "https://schedules.test")

	_, err := schedules.MetadataFromEnv()
	require.ErrorIs(t, err, schedules.ErrNotScheduledRun)
}

func TestMetadataFromEnvRejectsAnInvalidRun(t *testing.T) {
	tests := []struct {
		name      string
		overrides map[string]string
		message   string
	}{
		{"empty name", map[string]string{"KHULNASOFT_SCHEDULE_NAME": ""}, "KHULNASOFT_SCHEDULE_NAME is not set"},
		{"missing expression", map[string]string{"KHULNASOFT_SCHEDULE_EXPRESSION": ""}, "KHULNASOFT_SCHEDULE_EXPRESSION is not set"},
		{"malformed time", map[string]string{"KHULNASOFT_SCHEDULE_SCHEDULED_AT": "noon"}, `invalid KHULNASOFT_SCHEDULE_SCHEDULED_AT "noon"`},
		{"time without offset", map[string]string{"KHULNASOFT_SCHEDULE_SCHEDULED_AT": "2026-09-02T12:00:00"}, "invalid KHULNASOFT_SCHEDULE_SCHEDULED_AT"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setEnv(t, runEnv)
			setEnv(t, tt.overrides)

			got, err := schedules.MetadataFromEnv()
			require.ErrorContains(t, err, tt.message)
			require.NotErrorIs(t, err, schedules.ErrNotScheduledRun)
			require.Zero(t, got)
		})
	}
}
