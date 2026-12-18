#!/usr/bin/perl
# Replaces real addresses and device names in terminal output so recordings don't publish them.
# Pairs come from ADB_QC_REDACT ("real=fake,real=fake"); keep each fake the same length as the
# real value so menus stay aligned. Works on raw chunks because prompts redraw without newlines.
use strict;
use warnings;

my @pairs = map { [ split /=/, $_, 2 ] } grep { length } split /,/, ($ENV{ADB_QC_REDACT} // '');
$| = 1;
while (sysread(STDIN, my $chunk, 4096)) {
  $chunk =~ s/\Q$_->[0]\E/$_->[1]/g for @pairs;
  print $chunk;
}
