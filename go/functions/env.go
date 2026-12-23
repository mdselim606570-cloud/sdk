package functions

import "os"

// Env is a snapshot of Khulnasoft system environment variables. Values remain
// strings, including flags such as Khulnasoft, CI, and SkewProtectionEnabled.
// Unset and empty variables both produce an empty string.
//
// Env includes AutomationBypassSecret. Do not log or serialize the entire value.
type Env struct {
	Khulnasoft             string // KHULNASOFT
	CI                     string // CI
	DeploymentEnv          string // KHULNASOFT_ENV
	URL                    string // KHULNASOFT_URL, without a URL scheme
	BranchURL              string // KHULNASOFT_BRANCH_URL, without a URL scheme
	ProjectProductionURL   string // KHULNASOFT_PROJECT_PRODUCTION_URL, without a URL scheme
	Region                 string // KHULNASOFT_REGION, the function's execution region
	DeploymentID           string // KHULNASOFT_DEPLOYMENT_ID
	SkewProtectionEnabled  string // KHULNASOFT_SKEW_PROTECTION_ENABLED
	AutomationBypassSecret string // KHULNASOFT_AUTOMATION_BYPASS_SECRET
	GitProvider            string // KHULNASOFT_GIT_PROVIDER
	GitRepoSlug            string // KHULNASOFT_GIT_REPO_SLUG
	GitRepoOwner           string // KHULNASOFT_GIT_REPO_OWNER
	GitRepoID              string // KHULNASOFT_GIT_REPO_ID
	GitCommitRef           string // KHULNASOFT_GIT_COMMIT_REF
	GitCommitSHA           string // KHULNASOFT_GIT_COMMIT_SHA
	GitCommitMessage       string // KHULNASOFT_GIT_COMMIT_MESSAGE
	GitCommitAuthorLogin   string // KHULNASOFT_GIT_COMMIT_AUTHOR_LOGIN
	GitCommitAuthorName    string // KHULNASOFT_GIT_COMMIT_AUTHOR_NAME
	GitPreviousSHA         string // KHULNASOFT_GIT_PREVIOUS_SHA
	GitPullRequestID       string // KHULNASOFT_GIT_PULL_REQUEST_ID
}

// GetEnv reads the current process environment on every call.
func GetEnv() Env {
	return readEnv(os.Getenv)
}

// EnvFrom reads system environment variables from values without consulting the
// process environment. A nil map produces an empty Env.
func EnvFrom(values map[string]string) Env {
	return readEnv(func(key string) string { return values[key] })
}

func readEnv(get func(string) string) Env {
	return Env{
		Khulnasoft:             get("KHULNASOFT"),
		CI:                     get("CI"),
		DeploymentEnv:          get("KHULNASOFT_ENV"),
		URL:                    get("KHULNASOFT_URL"),
		BranchURL:              get("KHULNASOFT_BRANCH_URL"),
		ProjectProductionURL:   get("KHULNASOFT_PROJECT_PRODUCTION_URL"),
		Region:                 get("KHULNASOFT_REGION"),
		DeploymentID:           get("KHULNASOFT_DEPLOYMENT_ID"),
		SkewProtectionEnabled:  get("KHULNASOFT_SKEW_PROTECTION_ENABLED"),
		AutomationBypassSecret: get("KHULNASOFT_AUTOMATION_BYPASS_SECRET"),
		GitProvider:            get("KHULNASOFT_GIT_PROVIDER"),
		GitRepoSlug:            get("KHULNASOFT_GIT_REPO_SLUG"),
		GitRepoOwner:           get("KHULNASOFT_GIT_REPO_OWNER"),
		GitRepoID:              get("KHULNASOFT_GIT_REPO_ID"),
		GitCommitRef:           get("KHULNASOFT_GIT_COMMIT_REF"),
		GitCommitSHA:           get("KHULNASOFT_GIT_COMMIT_SHA"),
		GitCommitMessage:       get("KHULNASOFT_GIT_COMMIT_MESSAGE"),
		GitCommitAuthorLogin:   get("KHULNASOFT_GIT_COMMIT_AUTHOR_LOGIN"),
		GitCommitAuthorName:    get("KHULNASOFT_GIT_COMMIT_AUTHOR_NAME"),
		GitPreviousSHA:         get("KHULNASOFT_GIT_PREVIOUS_SHA"),
		GitPullRequestID:       get("KHULNASOFT_GIT_PULL_REQUEST_ID"),
	}
}
