# Prints the entries of the "## [Unreleased]" section of CHANGELOG.md without the blank lines
# around them, as the release notes of a pre-release. Prints nothing when the section is empty
# and fails when the file has no such section.
#
#   awk -f unreleased-entries.awk CHANGELOG.md

{ sub(/\r$/, "") }

inside && /^## / { exit }

inside && /^[ \t]*$/ {
    if (printed) pending_blank_lines++
    next
}

inside {
    for (; pending_blank_lines > 0; pending_blank_lines--) print ""
    print
    printed = 1
}

$0 == "## [Unreleased]" {
    inside = 1
    found = 1
}

END {
    if (!found) {
        print FILENAME " has no '## [Unreleased]' heading." > "/dev/stderr"
        exit 1
    }
}
