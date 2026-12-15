vars=()
YELLOW="\e[0;33m"
RED="\e[0;31m"
CLEAR="\e[0m"
files=$(find . -name .env) # Get all .env


###
### Get all env variable
###
for file in $files; do
    while read var; do
        vars+=( $var )
    done < $file
done

###
### Cut env var to have only the value
###
trimed_var=""
for var in ${vars[@]}; do
    trimed_var+="${var#*=}"
    trimed_var+='\|'
done
to_check=""
warning=""
error=""

format_output_line() {
    printf "\t%b%s%b:%s:%b%s%b" "$RED" "${1%%:*}" "$CLEAR" "$(echo "$1" | sed -E 's/^[^:]*:([^:]*):.*/\1/')" "$YELLOW" "$(echo "$1" | sed -E 's/^[^:]*:[^:]*://')" "$CLEAR"
}

if [ "$trimed_var" != "" ]; then # If some env var are found then check all file
    trimed_var="${trimed_var%\\*}"

    ## Check all call to env variables
    while IFS= read -r ligne; do
        file="${ligne%%:*}"
        extention="${file##*.}"
        if [ "$extention" = "ts" ]; then
            if [[ "$ligne" == *log* || "$ligne" == *return* ]]; then
                error+="$(format_output_line "$ligne")"$'\n'
            else
                to_check+="$(format_output_line "$ligne")"$'\n'
            fi
        fi
    done < <(grep -rn "process.env." . --exclude-dir=node_modules)

    ## Check all usage of env value
    while IFS= read -r ligne; do
        file="${ligne%%:*}"
        extention="${file##*.}"
        if [ "$extention" = "md" ]; then
            warning+="$(format_output_line "$ligne")"$'\n'
        elif [ "$extention" != "env" ] && [ "$extention" != "example" ]; then
            error+="$(format_output_line "$ligne")"$'\n'
        fi
    done < <(grep -rn "$trimed_var" . --exclude-dir=node_modules)
fi

###
### Display all warning and error
###
printf "ENVIRONMENT VARIABLES USED:\n%s" "$to_check"
if [ "$to_check" = "" ]; then
    printf "\tNo environment variable used\n"
fi

printf "\n%bWARNING:\n%b%s" "$YELLOW" "$CLEAR" "$warning"
if [ "$warning" = "" ]; then
    printf "\tNo warning\n"
fi

printf "\n%bERROR:\n%b%s" "$RED" "$CLEAR" "$error"
if [ "$error" = "" ]; then
    printf "\tNo error\n"
fi
