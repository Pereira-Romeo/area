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
first_trimed_var=""
last_trimed_var=""
for var in ${vars[@]}; do
    first_trimed_var+="${var%%=*}"
    first_trimed_var+='\|'
    last_trimed_var+="${var#*=}"
    last_trimed_var+='\|'
done
to_check=""
warning=""
error=""
if [ "$last_trimed_var" != "" ]; then # If some env var are found then check all file
    first_trimed_var="${first_trimed_var%\\*}"
    last_trimed_var="${last_trimed_var%\\*}"

    ## Check all call to env variables
    while IFS= read -r ligne; do
        file="${ligne%%:*}"
        extention="${file##*.}"
        if [ "$extention" = "ts" ]; then
            if [[ "$ligne" == *log* || "$ligne" == *return* ]]; then
                error+="$(printf "\t%b%s%b:%s:%b%s%b" "$RED" "${ligne%%:*}" "$CLEAR" "$(echo "$ligne" | sed -E 's/^[^:]*:([^:]*):.*/\1/')" "$YELLOW" "$(echo "$ligne" | sed -E 's/^[^:]*:[^:]*://')" "$CLEAR")"$'\n'
            else
                to_check+="$(printf "\t%b%s%b:%s:%b%s%b" "$RED" "${ligne%%:*}" "$CLEAR" "$(echo "$ligne" | sed -E 's/^[^:]*:([^:]*):.*/\1/')" "$YELLOW" "$(echo "$ligne" | sed -E 's/^[^:]*:[^:]*://')" "$CLEAR")"$'\n'
            fi
        fi
    done < <(grep -rn "$first_trimed_var" .)

    ## Check all usage of env value
    while IFS= read -r ligne; do
        file="${ligne%%:*}"
        extention="${file##*.}"
        if [ "$extention" = "md" ]; then
            warning+="$(printf "\t%b%s%b:%s:%b%s%b" "$RED" "${ligne%%:*}" "$CLEAR" "$(echo "$ligne" | sed -E 's/^[^:]*:([^:]*):.*/\1/')" "$YELLOW" "$(echo "$ligne" | sed -E 's/^[^:]*:[^:]*://')" "$CLEAR")"$'\n'
        elif [ "$extention" != "env" ] && [ "$extention" != "example" ]; then
            error+="$(printf "\t%b%s%b:%s:%b%s%b" "$RED" "${ligne%%:*}" "$CLEAR" "$(echo "$ligne" | sed -E 's/^[^:]*:([^:]*):.*/\1/')" "$YELLOW" "$(echo "$ligne" | sed -E 's/^[^:]*:[^:]*://')" "$CLEAR")"$'\n'
        fi
    done < <(grep -rn "$last_trimed_var" .)
fi

###
### Display all warning and error
###
printf "ENVIRONMENT VARIABLES USED:\n%s" "$to_check"
if [ "$warning" = "" ]; then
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
