# Contribution guidelines

We welcome contributions from the open source community.
If you want to contribute, we ask you to follow these guidelines.
Please reach out to [us](https://github.com/infonl/zgw-office-addin/discussions) if you have questions or wish to contribute.

## Code of conduct

Please follow our [Code of Conduct](./CODE_OF_CONDUCT.md) when contributing.

## Coding conventions

We use the following code and API conventions:
- [REST API URI Naming Conventions and Best Practices](https://restfulapi.net/resource-naming/)

### Lint rules not yet on

Each `eslint.config.mjs` has lists of rules that the code does not pass yet (`rulesNotYetOn`, `testRulesNotYetOn`).
These lists should only get shorter: do not add rules to them. To switch a rule on, fix its findings, remove it from
the list and run `npm run check` from the repository root.

## License

The license information for this project can be found in [LICENSE.md](LICENSE.md).

## Conventional Commits

We use [Conventional Commits](https://www.conventionalcommits.org) for our commit messages.
Specifically we use the following format for our commit messages:

```
<type>[optional scope]: <description>

[body]

[footer]
```

When you create a Pull Request (PR) please follow the following instructions to comply to our Conventional Commits guidelines:
1. Make sure the PR title complies to: `<type>[optional scope]: <description>`. E.g. `feat: add new feature`.
2. In the PR body fill in the body consisting of one line of text. E.g. `Added new exciting feature.`
3. In the footer reference the JIRA issue (typically a subtask) number from our JIRA project as follows:
    `Solves XXX`, where `XXX` is the reference to the (JIRA) issue number.

