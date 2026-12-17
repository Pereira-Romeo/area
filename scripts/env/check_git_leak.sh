RED=$(tput setaf 1)
GREEN=$(tput setaf 2)
NORMAL=$(tput sgr0)
trimed_var=()
declare -A seen=()

get_file() {
    local change="$(echo "$1" | head -n 1)"
    local file_name="${change##* b/}"
    printf "%s" "$file_name"
}

get_list_env() {
    local files=$(find . -name .env)
    local vars=()

    for file in $files; do
        while IFS= read -r var || [[ -n "$var" ]]; do
            [[ -z "$var" || "$var" == "#"* ]] && continue
            vars+=( $var )
        done < $file
    done
    for var in ${vars[@]}; do
        local val="${var#*=}"
        if [[ -z "${seen["$val"]}" ]]; then
            seen["$val"]=1
            trimed_var+=($val)
        fi
    done
}

check_leak() {
    local to_check=$1
    local vars=$2
    local name=$3
    local hash=$4
    local mode=$5
    for var in "${trimed_var[@]}"; do
        if [[ "$to_check" == *"$var"* ]]; then
            # echo "$to_check"
            printf "${RED}%s${NORMAL} found in %s, commit %s in the %s\n" "$var" "$name" "$hash" "$mode"
        fi
    done
}

display_error() {
    if [[ "$1" != "" ]]; then
        leak="false"
        printf "%s\n" "$1"
    fi
}

leak=""
get_list_env

while read -r commit_hash; do

    message=$(git log -1 --pretty=%B "$commit_hash")
    diff_content=$(git show --format="" "$commit_hash")
    file_name="$(get_file "$diff_content")"
    leak_message="$(check_leak "$message" "$trimed_var" "$file_name" "$commit_hash" "commit message")"
    leak_change="$(check_leak "$diff_content" "$trimed_var" "$file_name" "$commit_hash" "changes")"
    display_error "$leak_message"
    display_error "$leak_change"

done < <(git rev-list --reverse HEAD)

if [[ "$leak" == "" ]]; then
    printf "${GREEN}No leak found${NORMAL}\n"
fi