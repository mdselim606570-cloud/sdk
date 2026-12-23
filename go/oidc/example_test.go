package oidc_test

import (
	"context"
	"fmt"
	"os"

	"github.com/khulnasoft/sdk/go/oidc"
)

func ExampleGetToken() {
	// Khulnasoft sets the token. The example sets one so that it runs anywhere
	err := os.Setenv("KHULNASOFT_OIDC_TOKEN", "header.e30.signature")
	if err != nil {
		panic(err)
	}

	err = os.Unsetenv("KHULNASOFT_OIDC_TOKEN_FILE")
	if err != nil {
		panic(err)
	}

	token, err := oidc.GetToken(context.Background(), nil)
	if err != nil {
		panic(err)
	}

	fmt.Println("Authorization: Bearer " + token)
	// Output: Authorization: Bearer header.e30.signature
}
