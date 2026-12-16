# Moves the entries a release lists under "## [Unreleased]" in CHANGELOG.md under a heading for
# its version, and prints the updated file. Prints CHANGELOG.md unchanged when the release lists
# no entries that an earlier release has not listed already.
#
#   awk -v version=v1.2.3 -v date=2026-12-16 [-v notes_file=FILE] -f mark-as-released.awk RELEASED_CHANGELOG CHANGELOG.md
#
# RELEASED_CHANGELOG is CHANGELOG.md as of the released commit, CHANGELOG.md the file on main.
# - Entries added on main after the released commit stay unreleased, so releasing a pre-release
#   that is not the newest one moves only its own entries.
# - Entries that the section of an earlier release on main lists already are left out. A
#   pre-release built before the pull request that marked the previous version was merged still
#   lists the entries of that version.
# notes_file receives the entries of the new section, as the notes of the release; it is not
# written when nothing changes. An entry is a list item starting with "- " or "* " together with
# the lines that continue it; "### " headings group the entries.

BEGIN {
    if (ARGC != 3 || version == "" || date == "")
        fail("usage: awk -v version=v1.2.3 -v date=2026-12-16 [-v notes_file=FILE] -f mark-as-released.awk RELEASED_CHANGELOG CHANGELOG.md")
}

{ sub(/\r$/, "") }

# file is 1 while reading RELEASED_CHANGELOG and 2 while reading CHANGELOG.md.
FNR == 1 {
    file++
    part = "before"
}

part == "unreleased" && /^## / { part = "earlier" }

part == "before" && $0 == "## [Unreleased]" {
    part = "unreleased"
    has_unreleased[file] = 1
    if (file == 2) head[++head_count] = $0
    next
}

file == 1 {
    if (part == "unreleased") released[++released_count] = $0
    next
}

part == "before" { head[++head_count] = $0; next }

part == "unreleased" { unreleased[++unreleased_count] = $0; next }

# The sections of the earlier releases.
{
    if (index($0, "## " version " ") == 1 || $0 == "## " version)
        fail(ARGV[2] " already has a section for " version ".")
    earlier[++earlier_count] = $0
}

END {
    if (failed) exit 1
    if (file != 2) fail("RELEASED_CHANGELOG or CHANGELOG.md is empty.")
    if (!(1 in has_unreleased)) fail(ARGV[1] " has no '## [Unreleased]' heading.")
    if (!(2 in has_unreleased)) fail(ARGV[2] " has no '## [Unreleased]' heading.")

    count = parse_entries(earlier, earlier_count, earlier_text, earlier_group)
    for (i = 1; i <= count; i++) listed_earlier[earlier_text[i]] = 1
    released_entry_count = parse_entries(released, released_count, released_text, released_group)
    for (i = 1; i <= released_entry_count; i++) listed_at_release[released_text[i]] = 1
    unreleased_entry_count = parse_entries(unreleased, unreleased_count, unreleased_text, unreleased_group)

    released_section = render(released_text, released_group, released_entry_count, listed_earlier)
    still_unreleased = render(unreleased_text, unreleased_group, unreleased_entry_count, listed_at_release)

    for (i = 1; i <= head_count; i++) print head[i]
    if (released_section == "") {
        for (i = 1; i <= unreleased_count; i++) print unreleased[i]
    } else {
        print ""
        if (still_unreleased != "") print still_unreleased
        print "## " version " - " date
        print ""
        printf "%s", released_section
        if (earlier_count > 0) print ""
        if (notes_file != "") printf "%s", released_section > notes_file
    }
    for (i = 1; i <= earlier_count; i++) print earlier[i]
}

# Splits lines into entries: fills text[1..n] with each entry and group[1..n] with the "### "
# heading above it, and returns n. Any other heading ends the entry above it.
function parse_entries(lines, line_count, text, group,    i, n, heading, in_entry) {
    for (i = 1; i <= line_count; i++) {
        if (lines[i] ~ /^#+ /) {
            heading = (lines[i] ~ /^### /) ? lines[i] : ""
            in_entry = 0
        } else if (lines[i] ~ /^[-*] / || (!in_entry && lines[i] !~ /^[ \t]*$/)) {
            text[++n] = lines[i]
            group[n] = heading
            in_entry = 1
        } else if (in_entry) {
            text[n] = text[n] "\n" lines[i]
        }
    }
    for (i = 1; i <= n; i++) sub(/[ \t\n]+$/, "", text[i])
    return n
}

# Returns the entries that are not keys of left_out, under their headings and with a blank line
# between the groups, every line ending in a newline. Returns "" when no entry is left.
function render(text, group, count, left_out,    i, result, shown_group) {
    # SUBSEP stands for "no heading yet", because it differs from every heading, "" included.
    shown_group = SUBSEP
    for (i = 1; i <= count; i++) {
        if (text[i] in left_out) continue
        if (group[i] != shown_group) {
            if (shown_group != SUBSEP) result = result "\n"
            if (group[i] != "") result = result group[i] "\n\n"
            shown_group = group[i]
        }
        result = result text[i] "\n"
    }
    return result
}

function fail(message) {
    print "mark-as-released.awk: " message > "/dev/stderr"
    failed = 1
    exit 1
}
