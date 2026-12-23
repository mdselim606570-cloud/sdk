package functions_test

import (
	"testing"

	"github.com/khulnasoft/sdk/go/functions"
)

func TestEnvironmentVariables(t *testing.T) {
	values := map[string]string{
		"KHULNASOFT":                          "1",
		"CI":                                  "true",
		"KHULNASOFT_ENV":                      "preview",
		"KHULNASOFT_URL":                      "deployment.khulnasoft.app",
		"KHULNASOFT_BRANCH_URL":               "branch.khulnasoft.app",
		"KHULNASOFT_PROJECT_PRODUCTION_URL":   "example.com",
		"KHULNASOFT_REGION":                   "iad1",
		"KHULNASOFT_DEPLOYMENT_ID":            "dpl_example",
		"KHULNASOFT_SKEW_PROTECTION_ENABLED":  "1",
		"KHULNASOFT_AUTOMATION_BYPASS_SECRET": "test-only-secret",
		"KHULNASOFT_GIT_PROVIDER":             "github",
		"KHULNASOFT_GIT_REPO_SLUG":            "repo",
		"KHULNASOFT_GIT_REPO_OWNER":           "owner",
		"KHULNASOFT_GIT_REPO_ID":              "123",
		"KHULNASOFT_GIT_COMMIT_REF":           "feature/context",
		"KHULNASOFT_GIT_COMMIT_SHA":           "abc123",
		"KHULNASOFT_GIT_COMMIT_MESSAGE":       "Add context helpers",
		"KHULNASOFT_GIT_COMMIT_AUTHOR_LOGIN":  "contributor",
		"KHULNASOFT_GIT_COMMIT_AUTHOR_NAME":   "Example Developer",
		"KHULNASOFT_GIT_PREVIOUS_SHA":         "def456",
		"KHULNASOFT_GIT_PULL_REQUEST_ID":      "42",
	}
	want := functions.Env{
		Khulnasoft: "1", CI: "true", DeploymentEnv: "preview",
		URL: "deployment.khulnasoft.app", BranchURL: "branch.khulnasoft.app", ProjectProductionURL: "example.com",
		Region: "iad1", DeploymentID: "dpl_example", SkewProtectionEnabled: "1", AutomationBypassSecret: "test-only-secret",
		GitProvider: "github", GitRepoSlug: "repo", GitRepoOwner: "owner", GitRepoID: "123",
		GitCommitRef: "feature/context", GitCommitSHA: "abc123", GitCommitMessage: "Add context helpers",
		GitCommitAuthorLogin: "contributor", GitCommitAuthorName: "Example Developer", GitPreviousSHA: "def456", GitPullRequestID: "42",
	}
	if got := functions.EnvFrom(values); got != want {
		t.Fatalf("EnvFrom() = %+v; want %+v", got, want)
	}
	for key, value := range values {
		t.Setenv(key, value)
	}
	snapshot := functions.GetEnv()
	if snapshot != want {
		t.Fatalf("GetEnv() = %+v; want %+v", snapshot, want)
	}
	if got := functions.EnvFrom(nil); got != (functions.Env{}) {
		t.Fatal("EnvFrom(nil) read process environment")
	}
	for key := range values {
		t.Setenv(key, "")
		values[key] = ""
	}
	if got := functions.GetEnv(); got != (functions.Env{}) {
		t.Fatalf("GetEnv() with empty variables = %+v", got)
	}
	if got := functions.EnvFrom(values); got != (functions.Env{}) {
		t.Fatalf("EnvFrom() with empty variables = %+v", got)
	}
	if snapshot != want {
		t.Fatal("environment mutation changed snapshot")
	}
}

func TestEnvFromPreservesValues(t *testing.T) {
	values := map[string]string{"CI": "0", "KHULNASOFT_GIT_PULL_REQUEST_ID": "001", "KHULNASOFT_GIT_COMMIT_MESSAGE": "  message\n"}
	snapshot := functions.EnvFrom(values)
	values["CI"] = "1"
	if snapshot.CI != "0" || snapshot.GitPullRequestID != "001" || snapshot.GitCommitMessage != "  message\n" {
		t.Fatalf("values were coerced or snapshot mutated: %+v", snapshot)
	}
}
