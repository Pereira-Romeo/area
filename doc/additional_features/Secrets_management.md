# Secrets Management

## 1. Overview

This document describes the security measures implemented to detect, prevent, and monitor the exposure of sensitive information, particularly environment variables, credentials, and other secrets.

Sensitive information includes, but is not limited to:

- API keys and access tokens.
- Database credentials (usernames and passwords).
- Private keys and authentication keys.
- Environment variables containing sensitive information.
- Service account credentials.
- Certificates and private keys.
- Any other confidential information that could compromise the security of the application or its infrastructure.

The objective is to ensure that sensitive information is not accidentally exposed in the source code, configuration files, Git history, or CI/CD pipelines.

## 2. Security Measures Implemented

### 2.1. Manual Security Checks

A dedicated script is available to identify potential leaks of sensitive information.

To scan the current project and its Git history, run the following command:

```bash
./scripts/env_security.sh
```

The script analyzes the project to identify potential secrets, including:

    Sensitive information written directly in source code or configuration files.
    Credentials or tokens accidentally committed to the repository.
    Potential leaks of environment variables.
    Sensitive information present in previous Git commits.

If suspicious information is detected, a report will be generated. These reports should be reviewed manually to determine whether the detected elements represent actual security risks.

You can use the cat command to inspect the generated reports:
```bash
cat <report_file>
```
#### Scan the Current Project Only

To scan the current project without analyzing its Git history, run:
bash

``` bash
./scripts/env_security.sh --usage
```

#### Scan the Git History Only

To analyze the repository's Git history and identify secrets that may have been committed in previous revisions, run:

``` bash
./scripts/env_security.sh --git
```

#### Display Available Options

If you need help or want to see the available options, run:

``` bash
./scripts/env_security.sh -h
```

***Important***: Detecting and removing a secret from the current source code does not remove it from the Git history. If a valid credential has been exposed, it must be considered compromised and immediately revoked or rotated. Removing it from the repository alone is not sufficient.

### 2.2. Automatic Security Checks

Automated secret detection is integrated into the CI/CD pipeline using Gitleaks.

Gitleaks scans the repository to identify potentially exposed sensitive information, such as:

    API keys and access tokens.
    Passwords and authentication credentials.
    Private keys.
    Other patterns associated with sensitive information.

The automated check is executed as part of the CI pipeline.

If a potential secret is detected:

    Gitleaks reports the detected issue.
    A report containing the findings is generated and made available through the CI pipeline.
    The findings must be reviewed to determine whether they correspond to actual secrets.
    Any confirmed exposure must be addressed before the affected changes are considered safe to merge.

This automated mechanism provides an additional layer of protection by detecting accidental secret exposure before changes are integrated into the project.

## 3. Security Best Practices

In addition to the automated and manual checks described above, the following practices should be followed to reduce the risk of exposing sensitive information.
### 3.1. Environment Variables

    Never hardcode passwords, API keys, tokens, or other credentials directly into the source code.
    Store sensitive configuration values in environment variables or an appropriate secrets management solution.
    Never commit .env files containing real credentials to the Git repository.
    Provide a .env.example file containing only variable names and placeholder values when documenting the required configuration.
    Ensure that sensitive environment files are properly listed in .gitignore.

### 3.2. Git Repository

    Never commit secrets, even temporarily.
    Review changes before committing them.
    Run the manual security script when introducing new configuration files or modifying environment variables.
    Pay particular attention to Git history, as previously committed secrets may remain accessible even after being removed from the current version of the code.
    Rotate any credentials that may have been exposed.

### 3.3. CI/CD Pipeline

    Ensure that secret detection remains enabled in the CI pipeline.
    Avoid printing environment variables or credentials in CI logs.
    Use the CI/CD platform's dedicated secrets management features to store sensitive values.
    Restrict access to CI/CD variables according to the principle of least privilege.

## 4. Incident Handling

If a secret or sensitive piece of information is discovered in the repository or its history, the following actions should be taken:

    Identify the exposure: Determine which secret has been exposed and where it appears.
    Revoke or rotate the credential: Immediately invalidate the exposed credential and generate a replacement.
    Investigate the scope: Check whether the secret is present in other files, commits, branches, logs, or CI artifacts.
    Remove the exposure: Remove the sensitive information from the source code and, when necessary, clean the Git history.
    Update the configuration: Replace the compromised credential wherever it is used.
    Verify the fix: Run the security script and ensure that the issue is no longer detected.

## 5. Limitations

Secret detection tools provide an additional layer of security, but they cannot guarantee that all sensitive information will be detected.

In particular:

    Custom or obfuscated secrets may not match the detection patterns.
    Some findings may be false positives and require manual investigation.
    Secrets stored outside the repository may not be covered by repository scanning.
    A clean scan does not guarantee that the application or its infrastructure contains no exposed credentials.

For these reasons, automated scanning should always be combined with manual reviews and appropriate security practices.
