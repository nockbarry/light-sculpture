#!/usr/bin/env bash
# Runs the "3D Builds" command line tool. Set CAD_CLI to its cli.mjs, which comes with the artifact and isn't in this repo.
exec node "${CAD_CLI:?set CAD_CLI to the path of the 3D Builds cli.mjs}" "${@/#--/++}"
