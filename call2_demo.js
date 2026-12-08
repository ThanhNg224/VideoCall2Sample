var STRINGEE_SERVER_ADDRS;
var stringeeClient;
var sandboxUserId = '';
var sandboxConnecting = false;

var call;
var holdState = false;


STRINGEE_SERVER_ADDRS = ['wss://v1.stringee.com:6899/', 'wss://v2.stringee.com:6899/'];


$(document).ready(function () {
    $('#sdkVersion').html(StringeeUtil.version().version + '_build_' + StringeeUtil.version().build 
            + '_sample_1');
});

function switchCamera() {
    if (!call) return;
    
    
    call.switchCamera();
}

function shareScreen() {
    if (!call) return;
    call.startShareScreen();
}

function sendInfo(msg) {
    if (!call) return;
    call.sendInfo(msg, function (res) {
        console.log('sendInfo res', res);
    });
}

function testLogin() {
    if (sandboxConnecting || sandboxUserId) {
        return;
    }
    var tokenField = document.getElementById('demoAccessToken');
    var token = tokenField.value.trim();
    if (!token) {
        setCallStatus('Enter a short-lived sandbox access token.');
        return;
    }
    if (typeof StringeeClient !== 'function') {
        setCallStatus('Stringee SDK could not load.');
        return;
    }
    tokenField.value = '';
    sandboxConnecting = true;
    updateSandboxControls();
    setCallStatus('Connecting...');
    try {
        stringeeClient = new StringeeClient(STRINGEE_SERVER_ADDRS);
        settingsClientEvents(stringeeClient);
        stringeeClient.connect(token);
    } catch {
        resetSandboxSession('Connection could not start. Try a new sandbox token.');
    }
}

function updateSandboxControls() {
    $('#loginBtn').prop('disabled', sandboxConnecting || !!sandboxUserId);
    $('#call2Btn').prop('disabled', !sandboxUserId || !!call);
    $('#call2HangupBtn, #muteBtn, #enableVideoBtn').prop('disabled', !call);
    $('#loggedUserId').text(sandboxUserId || 'Not logged');
}

function resetSandboxSession(status) {
    sandboxConnecting = false;
    sandboxUserId = '';
    stringeeClient = undefined;
    clearCurrentCall();
    setCallStatus(status);
}

function clearCurrentCall() {
    onstop();
    call = undefined;
    $('#incomingcallBox').hide();
    updateSandboxControls();
}

function settingsClientEvents(client) {
    client.on('authen', function (res) {
        if (client !== stringeeClient) return;
        if (res.r === 0 && typeof res.userId === 'string' && res.userId.trim()) {
            sandboxConnecting = false;
            sandboxUserId = res.userId.trim();
            updateSandboxControls();
            setCallStatus('Ready');
        } else {
            resetSandboxSession('Authentication failed. Check the sandbox access token.');
        }
    });
    client.on('disconnect', function () {
        if (client !== stringeeClient) return;
        resetSandboxSession('Disconnected. Sign in again to make a call.');
    });
    client.on('requestnewtoken', function () {
        if (client !== stringeeClient) return;
        resetSandboxSession('Sandbox token expired. Sign in with a new one.');
    });
    client.on('incomingcall2', function (call2) {
        if (client !== stringeeClient || !sandboxUserId || call) return;
        call = call2;
        settingCallEvent(call2);
        updateSandboxControls();
        $('#incomingcallBox').show();
        $('#incomingCallFrom').text(call2.fromNumber);
    });
}

function testCall2() {
    var toNumber = $('#toNumberBtn').val().trim();
    if (!stringeeClient || !sandboxUserId || !toNumber || call) {
        setCallStatus('Sign in and enter a sandbox destination.');
        return;
    }

    if (typeof StringeeCall2 !== 'function') {
        setCallStatus('Stringee Call2 SDK could not load.');
        return;
    }
    var nextCall = new StringeeCall2(stringeeClient, sandboxUserId, toNumber, true);
    call = nextCall;
    updateSandboxControls();
    settingCallEvent(nextCall);
    nextCall.makeCall(function (res) {
        if (call !== nextCall) return;
        if (res.r === 0) {
            setCallStatus('Calling...');
        } else {
            clearCurrentCall();
            setCallStatus('Call could not start. Check the sandbox destination.');
        }
    });
}

function settingCallEvent(call1) {
    call1.on('addlocalstream', function (stream) {
        console.log('addlocalstream, khong xu ly event nay, xu ly o event: addlocaltrack');
    });

    call1.on('addlocaltrack', function (localtrack1) {
        console.log('addlocaltrack', localtrack1);

        var element = localtrack1.attach();
        document.getElementById("local_videos").querySelector(".video-content").appendChild(element);
        // Remove inline styles to let CSS handle sizing
        element.removeAttribute("style");
    });

    call1.on('addremotetrack', function (track) {
        var element = track.attach();
        document.getElementById("remote_videos").querySelector(".video-content").appendChild(element);
        // Remove inline styles to let CSS handle sizing
        element.removeAttribute("style");
    });


    call1.on('removeremotetrack', function (track) {
        track.detachAndRemove();
    });

    call1.on('removelocaltrack', function (track) {
        track.detachAndRemove();
    });

    call1.on('signalingstate', function (state) {
        if (call !== call1) return;
        console.log('signalingstate ', state);
        if (state.code === 6) {
            $('#incomingcallBox').hide();
        }

        if (state.code === 6) {
            setCallStatus('Ended');
            clearCurrentCall();
        } else if (state.code === 3) {
            setCallStatus('Answered');
            test_stats();
        } else if (state.code === 5) {
            setCallStatus('User busy');
            clearCurrentCall();
        }
    });
    call1.on('mediastate', function (state) {
        console.log('mediastate ', state);
    });
    call1.on('otherdevice', function (msg) {
        console.log('otherdevice ', msg);
        if (msg.type == 'CALL2_STATE') {
            if (msg.code == 200 || msg.code == 486) {
                $('#incomingcallBox').hide();
            }
        }
    });
    call1.on('info', function (info) {
        console.log('++++info ', info);
    });
}

function testAnswer() {
    if (!call) return;
    call.answer(function (res) {
        console.log('answer res', res);
        if (res.r === 0) {
            test_stats();
            setCallStatus('Answered');
        }
    });
    $('#incomingcallBox').hide();
}

function testTransfer() {
    if (!call) return;
    console.log("testTransfer");
    var to = $('#transferNumberInput').val();
    var toType = $('#toType').val();
    var transferType = $('#transferType').val();
    call.transferCall(to, toType, transferType, console.log);
}

function testHold() {
    if (!call) return;
	console.log("testHold");
	var hold = holdState = !holdState;
	var hold = call.isOnHold;
	if (!hold) {
		call.sendHold(null, function (h) {
			var btn = document.getElementById("holdBtn");
			if (btn) {
				btn.innerHTML = h ? "Hold" : "Unhold";
			}
		}.bind(this, hold));
	} else {
		call.sendUnHold(function (h) {
			var btn = document.getElementById("holdBtn");
			if (btn) {
				btn.innerHTML = h ? "Hold" : "Unhold";
			}
		}.bind(this, hold));
	}
}

function testLeave() {
    if (!call) return;
    console.log("testLeave");
    call.leaveRoom();
}

function testReject() {
    if (!call) return;
    console.log('testReject');
    call.reject(function (res) {
        console.log('reject res', res);
    });
    $('#incomingcallBox').hide();
}

function testHangup() {
    if (!call) return;
    call.hangup(function (res) {
        console.log('hangup res', res);
    });
    clearCurrentCall();
}

function onstop() {
    console.log('=======onstop=====');

    if(timeout_stats){
        clearTimeout(timeout_stats);
        timeout_stats = undefined;
    }

    if (!call) {
        return;
    }

    (call.subscribedTracks || []).forEach(function (track) {
        track.detachAndRemove();
    });

}

function setCallStatus(status) {
    $('#txtStatus').text(status);
}

function testMute() {
    if (!call) return;
    if (call.muted) {
        call.mute(false);
        console.log('unmuted');
    } else {
        call.mute(true);
        console.log('muted');
    }
}

function testDisableVideo() {
    if (!call) return;
    if (call.localVideoEnabled) {
        call.enableLocalVideo(false);
        console.log('disable Local Video');
    } else {
        call.enableLocalVideo(true);
        console.log('enable Local Video');
    }
}

var timeout_stats;

function test_stats() {
    var time = 2000;//ms
    console.log('test_stats...');

    if (call && call.localTracks.length > 0) {
        call.localTracks[0].getBW().then((res) => {
            $('#audioSent').html(res.audioSent + ' kbits/s');
            $('#videoSent').html(res.videoSent + ' kbits/s');
        });
    }

    if (call && call.subscribedTracks.length > 0) {
        call.subscribedTracks[0].getBW().then((res) => {
            $('#audioReceived').html(res.audioReceived + ' kbits/s');
            $('#videoReceived').html(res.videoReceived + ' kbits/s');
        });
    }

    timeout_stats = setTimeout(function () {
        test_stats();
    }, time);
}