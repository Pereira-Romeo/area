rm -rf "./tmp"
clean_usage="$(cat ./scripts/env/template_clean_usage.txt)"
clean_git="$(cat ./scripts/env/template_clean_git.txt)"
GREEN=$(tput setaf 2)
NORMAL=$(tput sgr0)

if [ "$1" == "--usage" ]; then
    ./scripts/env/check_env_usage.sh
elif [ "$1" == "--git" ]; then
    ./scripts/env/check_git_leak.sh
else
    usage="$(./scripts/env/check_env_usage.sh)"
    git="$(./scripts/env/check_git_leak.sh)"
    if [[ "$usage" != "$clean_usage" ]]; then
        mkdir -p ./tmp/
        echo "$usage" > ./tmp/usage_rapport.tmp
        printf "Error found in the usage, look ./tmp/usage_rapport.tmp for more information\n"
    fi
    if [[ "$git" != "$clean_git" ]]; then
        mkdir -p ./tmp/
        echo "$git" > ./tmp/git_rapport.tmp
        printf "Error found in the git, look ./tmp/git_rapport.tmp for more information\n"
    fi
    if [ ! -d "./tmp/" ]; then
        echo "${GREEN}No error detected${NORMAL}"
    fi
fi
